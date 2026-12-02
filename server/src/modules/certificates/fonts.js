import 'regenerator-runtime/runtime.js'
import fs from 'node:fs'

const FONT_FILES = {
  serifBold: 'PlayfairDisplay-SemiBold.ttf',
  serifItalic: 'PlayfairDisplay-Italic.ttf',
  sansRegular: 'Figtree-Regular.ttf',
  sansBold: 'Figtree-SemiBold.ttf',
  devanagariRegular: 'NotoSansDevanagari-Regular.ttf',
  devanagariBold: 'NotoSansDevanagari-SemiBold.ttf',
  gurmukhiRegular: 'NotoSansGurmukhi-Regular.ttf',
  gurmukhiBold: 'NotoSansGurmukhi-SemiBold.ttf',
}

const fontBytesCache = new Map()

function loadFontBytes(key) {
  if (!fontBytesCache.has(key)) {
    const filename = FONT_FILES[key]
    if (!filename) {
      throw new Error(`Unknown font key: ${key}`)
    }
    const url = new URL(`./assets/fonts/${filename}`, import.meta.url)
    fontBytesCache.set(key, fs.readFileSync(url))
  }
  return fontBytesCache.get(key)
}

/**
 * Embeds all ZenFlow Latin, Devanagari, and Gurmukhi fonts into a PDFDocument using subsetting.
 */
export async function embedCertificateFonts(pdfDoc) {
  const entries = await Promise.all(
    Object.keys(FONT_FILES).map(async (key) => {
      const font = await pdfDoc.embedFont(loadFontBytes(key), { subset: true })
      return [key, font]
    }),
  )
  return Object.fromEntries(entries)
}

function classifyCodePoint(cp) {
  if (cp >= 0x0900 && cp <= 0x097f) return 'devanagari'
  if (cp >= 0x0a00 && cp <= 0x0a7f) return 'gurmukhi'
  return 'latin'
}

/**
 * Splits text into contiguous same-script runs so mixed-script names never render tofu boxes.
 */
export function segmentTextByScript(text) {
  const input = String(text ?? '')
  if (!input) return []

  const runs = []
  let currentScript = null
  let currentChunk = ''

  for (const ch of input) {
    const cp = ch.codePointAt(0)
    const isNeutral = ch === ' ' || ch === '-' || ch === '.' || ch === ',' || ch === '·' || ch === '(' || ch === ')'
    const script = isNeutral && currentScript ? currentScript : classifyCodePoint(cp)
    if (script !== currentScript && currentChunk) {
      runs.push({ script: currentScript, text: currentChunk })
      currentChunk = ''
    }
    currentScript = script
    currentChunk += ch
  }

  if (currentChunk) {
    runs.push({ script: currentScript || 'latin', text: currentChunk })
  }
  return runs
}

export function pickFontForScript(fonts, script, role = 'sansRegular') {
  if (script === 'devanagari') {
    return role === 'serifBold' || role === 'sansBold'
      ? fonts.devanagariBold
      : fonts.devanagariRegular
  }
  if (script === 'gurmukhi') {
    return role === 'serifBold' || role === 'sansBold'
      ? fonts.gurmukhiBold
      : fonts.gurmukhiRegular
  }
  return fonts[role] || fonts.sansRegular
}

export function measureSegmentedTextWidth(fonts, text, size, role = 'sansRegular') {
  const runs = segmentTextByScript(text)
  let total = 0
  for (const run of runs) {
    const font = pickFontForScript(fonts, run.script, role)
    total += font.widthOfTextAtSize(run.text, size)
  }
  return total
}
