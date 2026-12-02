import test from 'node:test'
import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
import { buildVerifyUrl, generateVerificationQrPng } from './qr.generator.js'
import { measureSegmentedTextWidth, segmentTextByScript } from './fonts.js'
import { DEFAULT_LAYOUT, generateCertificatePdf, normalizeLayout } from './pdf.generator.js'

const BASE_TEMPLATE = {
  id: 'tpl-classic',
  version: 1,
  name: 'ZenFlow Classic Ivory',
  issuerName: 'ZenFlow Yoga',
  signerName: 'Meera Kapoor',
  signerTitle: 'Head of Practice, ZenFlow',
  layout: DEFAULT_LAYOUT,
}

const BASE_MILESTONE = {
  id: 'ms-30',
  key: 'classes_30',
  name: '30-Class Practitioner',
  certificateTitle: 'Certificate of Completion',
}

test('buildVerifyUrl and generateVerificationQrPng create valid PNG QR buffers', async () => {
  assert.equal(
    buildVerifyUrl('zf-abc2345678', 'https://zenflow.example.com/'),
    'https://zenflow.example.com/verify/ZF-ABC2345678',
  )

  const qr = await generateVerificationQrPng({
    code: 'ZF-23456789AB',
    baseUrl: 'https://zenflow.example.com',
  })
  assert.equal(qr.verifyUrl, 'https://zenflow.example.com/verify/ZF-23456789AB')
  assert.equal(qr.buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
})

test('segmentTextByScript splits Latin, Devanagari, and Gurmukhi cleanly', () => {
  const mixed = segmentTextByScript('Ananya शर्मा ਸਿਮਰਨ')
  assert.deepEqual(
    mixed.map((r) => r.script),
    ['latin', 'devanagari', 'gurmukhi'],
  )
})

test('generateCertificatePdf produces a valid A4 landscape PDF and is byte-deterministic', async () => {
  const input = {
    certificate: {
      code: 'ZF-3K9P7W2M4X',
      title: 'Certificate of Completion',
      holderName: 'Ananya Deshmukh',
      description:
        'has demonstrated dedicated studio practice by completing 30 live yoga classes (24.5 hours) at ZenFlow.',
      issuedAt: '2026-12-01T08:30:00.000Z',
      metrics: { classes: 30, hours: 24.5, streak: 14 },
      metadata: { milestoneName: '30-Class Practitioner' },
    },
    milestone: BASE_MILESTONE,
    template: BASE_TEMPLATE,
    baseUrl: 'https://zenflow.example.com',
  }

  const first = await generateCertificatePdf(input)
  const second = await generateCertificatePdf(input)

  assert.equal(first.sha256, second.sha256)
  assert.equal(first.sizeBytes, second.sizeBytes)
  assert.ok(first.sizeBytes > 8000)
  assert.equal(first.pdfBuffer.subarray(0, 5).toString('ascii'), '%PDF-')
  assert.equal(first.verifyUrl, 'https://zenflow.example.com/verify/ZF-3K9P7W2M4X')

  const loaded = await PDFDocument.load(first.pdfBuffer)
  assert.equal(loaded.getPageCount(), 1)
  const size = loaded.getPage(0).getSize()
  assert.deepEqual(size, { width: 842, height: 595 })
  assert.match(loaded.getTitle() || '', /Ananya Deshmukh/)
})

test('generateCertificatePdf handles Devanagari, Gurmukhi, long wrapping names, and minimal layout defaults', async () => {
  const names = [
    { label: 'hindi', holderName: 'आरव शर्मा', code: 'ZF-HINDI23456' },
    { label: 'punjabi', holderName: 'ਸਿਮਰਨ ਕੌਰ', code: 'ZF-PUNJAB2345' },
    {
      label: 'long',
      holderName:
        'Dr. Chandrashekhar Venkatasubramanian-Rajagopalachari of Bengaluru Sanctuary',
      code: 'ZF-LONGNAME23',
    },
  ]

  for (const item of names) {
    const out = await generateCertificatePdf({
      certificate: {
        code: item.code,
        title: 'Certificate of Completion',
        holderName: item.holderName,
        description:
          'has completed 100 live yoga classes and 100 hours of mindful practice at ZenFlow.',
        issuedAt: '2026-12-02T09:00:00.000Z',
        metrics: { classes: 100, hours: 100, streak: 30 },
        metadata: { milestoneName: '100-Class Dedicated' },
      },
      milestone: BASE_MILESTONE,
      template: null, // verifies default layout resilience
      baseUrl: 'https://zenflow.example.com',
    })

    const loaded = await PDFDocument.load(out.pdfBuffer)
    assert.equal(loaded.getPageCount(), 1)
    assert.ok(out.sizeBytes > 8000, `${item.label} PDF should not be empty`)
  }
})

test('normalizeLayout clamps margins to at least 36pt and falls back safely', () => {
  const normalized = normalizeLayout({ margins: { top: 10, right: 12, bottom: 5, left: 20 } })
  assert.deepEqual(normalized.margins, { top: 36, right: 36, bottom: 36, left: 36 })
  assert.equal(typeof measureSegmentedTextWidth, 'function')
})
