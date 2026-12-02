import crypto from 'node:crypto'
import { format } from 'date-fns'
import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import {
  embedCertificateFonts,
  measureSegmentedTextWidth,
  pickFontForScript,
  segmentTextByScript,
} from './fonts.js'
import { generateVerificationQrPng } from './qr.generator.js'

export const DEFAULT_LAYOUT = {
  pageSize: { width: 842, height: 595 }, // A4 landscape in points
  margins: { top: 40, right: 44, bottom: 40, left: 44 },
  colors: {
    background: '#FAF6EF',
    primary: '#48684B',
    sageTint: '#DCE9D8',
    gold: '#B8923A',
    text: '#26362B',
    muted: '#5D6E62',
  },
  fonts: {
    titleSize: 30,
    holderNameSize: 34,
    bodySize: 13.5,
  },
  showWatermark: true,
  showSeal: true,
}

export function normalizeLayout(customLayout) {
  const layout = customLayout && typeof customLayout === 'object' ? customLayout : {}
  return {
    pageSize: {
      width: Number(layout.pageSize?.width) || DEFAULT_LAYOUT.pageSize.width,
      height: Number(layout.pageSize?.height) || DEFAULT_LAYOUT.pageSize.height,
    },
    margins: {
      top: Math.max(36, Number(layout.margins?.top) || DEFAULT_LAYOUT.margins.top),
      right: Math.max(36, Number(layout.margins?.right) || DEFAULT_LAYOUT.margins.right),
      bottom: Math.max(36, Number(layout.margins?.bottom) || DEFAULT_LAYOUT.margins.bottom),
      left: Math.max(36, Number(layout.margins?.left) || DEFAULT_LAYOUT.margins.left),
    },
    colors: {
      background: layout.colors?.background || DEFAULT_LAYOUT.colors.background,
      primary: layout.colors?.primary || DEFAULT_LAYOUT.colors.primary,
      sageTint: layout.colors?.sageTint || DEFAULT_LAYOUT.colors.sageTint,
      gold: layout.colors?.gold || DEFAULT_LAYOUT.colors.gold,
      text: layout.colors?.text || DEFAULT_LAYOUT.colors.text,
      muted: layout.colors?.muted || DEFAULT_LAYOUT.colors.muted,
    },
    fonts: {
      titleSize: Number(layout.fonts?.titleSize) || DEFAULT_LAYOUT.fonts.titleSize,
      holderNameSize: Number(layout.fonts?.holderNameSize) || DEFAULT_LAYOUT.fonts.holderNameSize,
      bodySize: Number(layout.fonts?.bodySize) || DEFAULT_LAYOUT.fonts.bodySize,
    },
    showWatermark: layout.showWatermark !== false,
    showSeal: layout.showSeal !== false,
  }
}

function hexToRgb(hex, fallbackHex) {
  const parse = (value) => {
    if (typeof value !== 'string') return null
    const clean = value.trim().replace(/^#/, '')
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
    return rgb(
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    )
  }
  return parse(hex) || parse(fallbackHex) || rgb(0.15, 0.21, 0.17)
}

async function embedOptionalImage(pdfDoc, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8
  if (!isPng && !isJpeg) return null
  return isPng ? pdfDoc.embedPng(buffer) : pdfDoc.embedJpg(buffer)
}

function fitDimensions(imgWidth, imgHeight, maxWidth, maxHeight) {
  const ratio = Math.min(maxWidth / imgWidth, maxHeight / imgHeight, 1)
  return {
    width: imgWidth * ratio,
    height: imgHeight * ratio,
  }
}

function drawSegmentedCenteredText(page, fonts, { text, centerX, y, size, role, color }) {
  const runs = segmentTextByScript(text)
  if (runs.length === 0) return 0

  let totalWidth = 0
  const measured = runs.map((run) => {
    const font = pickFontForScript(fonts, run.script, role)
    const width = font.widthOfTextAtSize(run.text, size)
    totalWidth += width
    return { ...run, font, width }
  })

  let cursorX = centerX - totalWidth / 2
  for (const run of measured) {
    page.drawText(run.text, {
      x: cursorX,
      y,
      size,
      font: run.font,
      color,
    })
    cursorX += run.width
  }
  return totalWidth
}

function drawTrackedCenteredText(page, font, { text, centerX, y, size, letterSpacing = 2.5, color }) {
  const chars = [...String(text || '')]
  if (chars.length === 0) return

  const widths = chars.map((ch) => font.widthOfTextAtSize(ch, size))
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + letterSpacing * Math.max(0, chars.length - 1)

  let cursorX = centerX - totalWidth / 2
  for (let i = 0; i < chars.length; i += 1) {
    page.drawText(chars[i], {
      x: cursorX,
      y,
      size,
      font,
      color,
    })
    cursorX += widths[i] + letterSpacing
  }
}

function wrapTextToLines(fonts, text, maxWidth, size, role, maxLines = 4) {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return []

  const lines = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (measureSegmentedTextWidth(fonts, candidate, size, role) <= maxWidth || !current) {
      current = candidate
    } else {
      lines.push(current)
      current = word
      if (lines.length === maxLines - 1) {
        break
      }
    }
  }

  const consumedWords = lines.join(' ').split(/\s+/).filter(Boolean).length
  const remainingWords = words.slice(consumedWords)
  if (remainingWords.length > 0) {
    let tail = remainingWords.join(' ')
    while (
      tail.length > 4 &&
      measureSegmentedTextWidth(fonts, `${tail}...`, size, role) > maxWidth
    ) {
      tail = tail.slice(0, -1).trimEnd()
    }
    lines.push(remainingWords.join(' ') === tail ? tail : `${tail}...`)
  } else if (current) {
    lines.push(current)
  }

  return lines.slice(0, maxLines)
}

function drawLotusPath(page, { x, y, scale, color, opacity = 1 }) {
  // Coordinates inside 0..100 x 0..64 viewbox centered around (50, 32)
  const centerPetal = 'M 50 6 C 59 20 59 42 50 54 C 41 42 41 20 50 6 Z'
  const leftPetal = 'M 47 52 C 30 48 22 30 28 14 C 37 22 44 36 47 52 Z'
  const rightPetal = 'M 53 52 C 70 48 78 30 72 14 C 63 22 56 36 53 52 Z'
  const outerLeft = 'M 44 54 C 24 56 10 42 12 26 C 23 30 35 40 44 54 Z'
  const outerRight = 'M 56 54 C 76 56 90 42 88 26 C 77 30 65 40 56 54 Z'
  const baseLeaf = 'M 26 57 Q 50 63 74 57 Q 50 54 26 57 Z'

  for (const path of [centerPetal, leftPetal, rightPetal, outerLeft, outerRight, baseLeaf]) {
    page.drawSvgPath(path, { x, y, scale, color, opacity })
  }
}

function drawCornerOrnaments(page, { left, right, top, bottom, primary, gold }) {
  const arm = 18
  const inset = 5
  const corners = [
    // top-left
    [
      { start: { x: left + inset, y: top - inset }, end: { x: left + inset + arm, y: top - inset } },
      { start: { x: left + inset, y: top - inset }, end: { x: left + inset, y: top - inset - arm } },
    ],
    // top-right
    [
      { start: { x: right - inset, y: top - inset }, end: { x: right - inset - arm, y: top - inset } },
      { start: { x: right - inset, y: top - inset }, end: { x: right - inset, y: top - inset - arm } },
    ],
    // bottom-left
    [
      { start: { x: left + inset, y: bottom + inset }, end: { x: left + inset + arm, y: bottom + inset } },
      { start: { x: left + inset, y: bottom + inset }, end: { x: left + inset, y: bottom + inset + arm } },
    ],
    // bottom-right
    [
      { start: { x: right - inset, y: bottom + inset }, end: { x: right - inset - arm, y: bottom + inset } },
      { start: { x: right - inset, y: bottom + inset }, end: { x: right - inset, y: bottom + inset + arm } },
    ],
  ]

  for (const pair of corners) {
    for (const seg of pair) {
      page.drawLine({ ...seg, thickness: 1.2, color: gold })
    }
  }

  const cornerPoints = [
    { x: left + inset, y: top - inset },
    { x: right - inset, y: top - inset },
    { x: left + inset, y: bottom + inset },
    { x: right - inset, y: bottom + inset },
  ]
  for (const pt of cornerPoints) {
    page.drawCircle({ x: pt.x, y: pt.y, size: 2.3, color: primary })
  }
}

function drawVectorSeal(page, fonts, { centerX, centerY, primary, gold, sageTint, bg }) {
  page.drawCircle({
    x: centerX,
    y: centerY,
    size: 32,
    color: sageTint,
    opacity: 0.45,
    borderColor: gold,
    borderWidth: 1.4,
  })
  page.drawCircle({
    x: centerX,
    y: centerY,
    size: 26,
    color: bg,
    opacity: 0.75,
    borderColor: primary,
    borderWidth: 0.9,
  })
  drawLotusPath(page, {
    x: centerX - 16,
    y: centerY + 13,
    scale: 0.32,
    color: primary,
    opacity: 0.9,
  })
  drawTrackedCenteredText(page, fonts.sansBold, {
    text: 'VERIFIED',
    centerX,
    y: centerY - 17,
    size: 5.5,
    letterSpacing: 1.4,
    color: gold,
  })
}

function drawCalligraphicFlourish(page, { centerX, y, color }) {
  page.drawSvgPath('M 0 18 C 12 4 24 24 38 11 C 50 1 58 21 72 13 C 84 6 95 16 112 10', {
    x: centerX - 56,
    y: y + 18,
    scale: 1,
    borderColor: color,
    borderWidth: 1.1,
    borderOpacity: 0.8,
  })
}

/**
 * Generates an A4 landscape print-quality certificate PDF deterministically using `pdf-lib` and QR/font embedding.
 */
export async function generateCertificatePdf({
  certificate,
  milestone = null,
  template = null,
  assets = {},
  baseUrl,
}) {
  const layout = normalizeLayout(template?.layout)
  const width = layout.pageSize.width
  const height = layout.pageSize.height
  const centerX = width / 2

  const bgColor = hexToRgb(layout.colors.background, DEFAULT_LAYOUT.colors.background)
  const primaryColor = hexToRgb(layout.colors.primary, DEFAULT_LAYOUT.colors.primary)
  const sageTintColor = hexToRgb(layout.colors.sageTint, DEFAULT_LAYOUT.colors.sageTint)
  const goldColor = hexToRgb(layout.colors.gold, DEFAULT_LAYOUT.colors.gold)
  const textColor = hexToRgb(layout.colors.text, DEFAULT_LAYOUT.colors.text)
  const mutedColor = hexToRgb(layout.colors.muted, DEFAULT_LAYOUT.colors.muted)

  const issuedAt = certificate?.issuedAt ? new Date(certificate.issuedAt) : new Date()
  const safeIssuedAt = Number.isNaN(issuedAt.getTime()) ? new Date(0) : issuedAt
  const issuedDateLabel = format(safeIssuedAt, 'MMMM d, yyyy')

  const pdfDoc = await PDFDocument.create()
  pdfDoc.registerFontkit(fontkit)

  const title = certificate?.title || milestone?.certificateTitle || 'Certificate of Completion'
  const holderName = certificate?.holderName || 'ZenFlow Practitioner'
  const issuerName = String(template?.issuerName || 'ZenFlow Yoga').trim()
  const signerName = String(template?.signerName || 'Meera Kapoor').trim()
  const signerTitle = String(template?.signerTitle || 'Head of Practice, ZenFlow').trim()
  const code = String(certificate?.code || 'ZF-PREVIEW000').trim().toUpperCase()
  const description =
    certificate?.description ||
    'has completed dedicated live yoga classes and mindful studio practice at ZenFlow.'

  pdfDoc.setTitle(`${title} - ${holderName}`)
  pdfDoc.setAuthor(issuerName)
  pdfDoc.setSubject(`ZenFlow Certificate ${code}`)
  pdfDoc.setCreator('ZenFlow Certificate Engine')
  pdfDoc.setProducer('ZenFlow Yoga')
  pdfDoc.setCreationDate(safeIssuedAt)
  pdfDoc.setModificationDate(safeIssuedAt)

  const page = pdfDoc.addPage([width, height])
  const fonts = await embedCertificateFonts(pdfDoc)

  const [{ buffer: qrBuffer, verifyUrl }, logoImg, signatureImg, sealImg] = await Promise.all([
    generateVerificationQrPng({
      code,
      baseUrl,
      darkColor: layout.colors.text,
      lightColor: layout.colors.background,
    }),
    embedOptionalImage(pdfDoc, assets.logoBuffer),
    embedOptionalImage(pdfDoc, assets.signatureBuffer),
    embedOptionalImage(pdfDoc, assets.sealBuffer),
  ])
  const qrImage = await pdfDoc.embedPng(qrBuffer)

  // 1. Warm ivory parchment canvas
  page.drawRectangle({ x: 0, y: 0, width, height, color: bgColor })

  // 2. Subtle botanical lotus watermark behind central typography (~6% opacity)
  if (layout.showWatermark) {
    drawLotusPath(page, {
      x: centerX - 150,
      y: height / 2 + 108,
      scale: 3.0,
      color: primaryColor,
      opacity: 0.055,
    })
  }

  // 3. Double architectural frame + corner ornaments
  const outerLeft = layout.margins.left - 14
  const outerRight = width - (layout.margins.right - 14)
  const outerBottom = layout.margins.bottom - 14
  const outerTop = height - (layout.margins.top - 14)

  page.drawRectangle({
    x: outerLeft,
    y: outerBottom,
    width: outerRight - outerLeft,
    height: outerTop - outerBottom,
    borderColor: primaryColor,
    borderWidth: 2.2,
  })

  const innerLeft = outerLeft + 9
  const innerRight = outerRight - 9
  const innerBottom = outerBottom + 9
  const innerTop = outerTop - 9

  page.drawRectangle({
    x: innerLeft,
    y: innerBottom,
    width: innerRight - innerLeft,
    height: innerTop - innerBottom,
    borderColor: goldColor,
    borderWidth: 0.85,
  })

  drawCornerOrnaments(page, {
    left: innerLeft,
    right: innerRight,
    top: innerTop,
    bottom: innerBottom,
    primary: primaryColor,
    gold: goldColor,
  })

  // 4. Header: Logo emblem + spaced uppercase issuer name
  let cursorY = innerTop - 26
  if (logoImg) {
    const fitted = fitDimensions(logoImg.width, logoImg.height, 92, 40)
    page.drawImage(logoImg, {
      x: centerX - fitted.width / 2,
      y: cursorY - fitted.height + 10,
      width: fitted.width,
      height: fitted.height,
    })
    cursorY -= fitted.height + 10
  } else {
    drawLotusPath(page, {
      x: centerX - 21,
      y: cursorY + 8,
      scale: 0.42,
      color: primaryColor,
      opacity: 0.95,
    })
    cursorY -= 32
  }

  drawTrackedCenteredText(page, fonts.sansBold, {
    text: issuerName.toUpperCase(),
    centerX,
    y: cursorY,
    size: 9.5,
    letterSpacing: 3.6,
    color: primaryColor,
  })

  // 5. Title + ornamental divider
  cursorY -= 42
  let titleSize = layout.fonts.titleSize
  const titleUpper = title.toUpperCase()
  while (titleSize > 20) {
    const chars = [...titleUpper]
    const trackedWidth =
      chars.reduce((s, ch) => s + fonts.serifBold.widthOfTextAtSize(ch, titleSize), 0) +
      2.4 * Math.max(0, chars.length - 1)
    if (trackedWidth <= innerRight - innerLeft - 72) break
    titleSize -= 1
  }
  drawTrackedCenteredText(page, fonts.serifBold, {
    text: titleUpper,
    centerX,
    y: cursorY,
    size: titleSize,
    letterSpacing: 2.4,
    color: textColor,
  })

  cursorY -= 16
  page.drawLine({
    start: { x: centerX - 135, y: cursorY },
    end: { x: centerX - 14, y: cursorY },
    thickness: 0.8,
    color: goldColor,
  })
  page.drawRectangle({
    x: centerX - 3,
    y: cursorY - 3,
    width: 6,
    height: 6,
    color: primaryColor,
  })
  page.drawLine({
    start: { x: centerX + 14, y: cursorY },
    end: { x: centerX + 135, y: cursorY },
    thickness: 0.8,
    color: goldColor,
  })

  // 6. Salutation + Holder Name (multi-script + auto-shrink / up to 2 lines)
  cursorY -= 32
  drawSegmentedCenteredText(page, fonts, {
    text: 'This is to certify that',
    centerX,
    y: cursorY,
    size: 14,
    role: 'serifItalic',
    color: mutedColor,
  })

  const maxNameWidth = innerRight - innerLeft - 110
  let nameFontSize = layout.fonts.holderNameSize
  while (
    nameFontSize > 23 &&
    measureSegmentedTextWidth(fonts, holderName, nameFontSize, 'serifBold') > maxNameWidth
  ) {
    nameFontSize -= 1
  }

  const nameLines =
    measureSegmentedTextWidth(fonts, holderName, nameFontSize, 'serifBold') <= maxNameWidth
      ? [holderName]
      : wrapTextToLines(fonts, holderName, maxNameWidth, nameFontSize, 'serifBold', 2)

  cursorY -= nameFontSize + 8
  for (let i = 0; i < nameLines.length; i += 1) {
    drawSegmentedCenteredText(page, fonts, {
      text: nameLines[i],
      centerX,
      y: cursorY - i * (nameFontSize + 6),
      size: nameFontSize,
      role: 'serifBold',
      color: textColor,
    })
  }
  if (nameLines.length > 1) {
    cursorY -= nameFontSize + 6
  }

  cursorY -= 12
  page.drawLine({
    start: { x: centerX - 165, y: cursorY },
    end: { x: centerX + 165, y: cursorY },
    thickness: 0.9,
    color: goldColor,
  })

  // 7. Body achievement description
  cursorY -= 26
  const bodySize = layout.fonts.bodySize
  const bodyLines = wrapTextToLines(fonts, description, 620, bodySize, 'sansRegular', 3)
  for (let i = 0; i < bodyLines.length; i += 1) {
    drawSegmentedCenteredText(page, fonts, {
      text: bodyLines[i],
      centerX,
      y: cursorY - i * 19,
      size: bodySize,
      role: 'sansRegular',
      color: textColor,
    })
  }

  // 8. Practice milestone summary band (Milestone · Classes/Hours/Streak · Issue Date)
  const stripY = innerBottom + 116
  const stripHeight = 36
  const stripWidth = 540
  const stripLeft = centerX - stripWidth / 2
  page.drawRectangle({
    x: stripLeft,
    y: stripY,
    width: stripWidth,
    height: stripHeight,
    color: sageTintColor,
    opacity: 0.42,
    borderColor: primaryColor,
    borderWidth: 0.6,
    borderOpacity: 0.55,
  })

  const milestoneName =
    milestone?.name || certificate?.metadata?.milestoneName || 'Practice Achievement'
  const metrics = certificate?.metrics && typeof certificate.metrics === 'object' ? certificate.metrics : {}
  const classesCount = Number(metrics.classes ?? 0)
  const hoursCount = Number(metrics.hours ?? 0)
  const metricSummary =
    classesCount > 0 || hoursCount > 0
      ? `${classesCount} Classes · ${hoursCount} Hours`
      : 'Verified Practice Record'

  const colCenters = [stripLeft + 100, centerX, stripLeft + stripWidth - 95]
  const colValues = [
    { label: 'MILESTONE', value: milestoneName },
    { label: 'PRACTICE RECORD', value: metricSummary },
    { label: 'ISSUED ON', value: issuedDateLabel },
  ]
  for (let i = 0; i < colValues.length; i += 1) {
    drawTrackedCenteredText(page, fonts.sansBold, {
      text: colValues[i].label,
      centerX: colCenters[i],
      y: stripY + 23,
      size: 6.5,
      letterSpacing: 1.5,
      color: mutedColor,
    })
    drawSegmentedCenteredText(page, fonts, {
      text: colValues[i].value,
      centerX: colCenters[i],
      y: stripY + 9,
      size: 9.5,
      role: 'sansBold',
      color: textColor,
    })
    if (i < 2) {
      const dividerX = (colCenters[i] + colCenters[i + 1]) / 2
      page.drawLine({
        start: { x: dividerX, y: stripY + 7 },
        end: { x: dividerX, y: stripY + stripHeight - 7 },
        thickness: 0.6,
        color: goldColor,
      })
    }
  }

  // 9. Footer: Signature (Left) · Seal (Center) · QR & Verification Code (Right)
  const footerBaseY = innerBottom + 24
  const sigCenterX = innerLeft + 145
  const sigLineY = footerBaseY + 34

  if (signatureImg) {
    const fitted = fitDimensions(signatureImg.width, signatureImg.height, 140, 42)
    page.drawImage(signatureImg, {
      x: sigCenterX - fitted.width / 2,
      y: sigLineY + 6,
      width: fitted.width,
      height: fitted.height,
    })
  } else {
    drawCalligraphicFlourish(page, {
      centerX: sigCenterX,
      y: sigLineY + 10,
      color: primaryColor,
    })
  }

  page.drawLine({
    start: { x: sigCenterX - 88, y: sigLineY },
    end: { x: sigCenterX + 88, y: sigLineY },
    thickness: 0.85,
    color: textColor,
  })
  drawSegmentedCenteredText(page, fonts, {
    text: signerName,
    centerX: sigCenterX,
    y: footerBaseY + 18,
    size: 10.5,
    role: 'sansBold',
    color: textColor,
  })
  drawSegmentedCenteredText(page, fonts, {
    text: signerTitle,
    centerX: sigCenterX,
    y: footerBaseY + 5,
    size: 8.5,
    role: 'sansRegular',
    color: mutedColor,
  })

  if (layout.showSeal) {
    if (sealImg) {
      const fitted = fitDimensions(sealImg.width, sealImg.height, 68, 68)
      page.drawImage(sealImg, {
        x: centerX - fitted.width / 2,
        y: footerBaseY + 10,
        width: fitted.width,
        height: fitted.height,
      })
    } else {
      drawVectorSeal(page, fonts, {
        centerX,
        centerY: footerBaseY + 40,
        primary: primaryColor,
        gold: goldColor,
        sageTint: sageTintColor,
        bg: bgColor,
      })
    }
  }

  const qrBlockCenterX = innerRight - 140
  const qrSize = 58
  page.drawRectangle({
    x: qrBlockCenterX - qrSize / 2 - 4,
    y: footerBaseY + 23,
    width: qrSize + 8,
    height: qrSize + 8,
    color: bgColor,
    borderColor: primaryColor,
    borderWidth: 0.65,
    borderOpacity: 0.55,
  })
  page.drawImage(qrImage, {
    x: qrBlockCenterX - qrSize / 2,
    y: footerBaseY + 27,
    width: qrSize,
    height: qrSize,
  })
  drawSegmentedCenteredText(page, fonts, {
    text: 'Verify certificate',
    centerX: qrBlockCenterX,
    y: footerBaseY + 13,
    size: 7.5,
    role: 'sansRegular',
    color: mutedColor,
  })
  drawTrackedCenteredText(page, fonts.sansBold, {
    text: code,
    centerX: qrBlockCenterX,
    y: footerBaseY + 2,
    size: 8.5,
    letterSpacing: 1.1,
    color: textColor,
  })

  const pdfBytes = await pdfDoc.save({ useObjectStreams: false })
  const pdfBuffer = Buffer.from(pdfBytes)
  const sha256 = crypto.createHash('sha256').update(pdfBuffer).digest('hex')

  return {
    pdfBuffer,
    sha256,
    sizeBytes: pdfBuffer.length,
    verifyUrl,
    templateVersion: Number(template?.version || 1),
  }
}
