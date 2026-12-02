import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_LAYOUT, generateCertificatePdf } from '../src/modules/certificates/pdf.generator.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outputDir = path.resolve(__dirname, '../../docs/certificate-samples')

const SAMPLES = [
  {
    filename: 'sample-latin.pdf',
    certificate: {
      code: 'ZF-LATIN34567',
      title: 'Certificate of Completion',
      holderName: 'Ananya Deshmukh',
      description:
        'has demonstrated dedicated studio practice by completing 30 live yoga classes (24.5 hours) at ZenFlow.',
      issuedAt: '2026-12-01T08:30:00.000Z',
      metrics: { classes: 30, hours: 24.5, streak: 14 },
      metadata: { milestoneName: '30-Class Practitioner' },
    },
    milestone: { id: 'm1', name: '30-Class Practitioner', certificateTitle: 'Certificate of Completion' },
  },
  {
    filename: 'sample-hindi.pdf',
    certificate: {
      code: 'ZF-HINDI34567',
      title: 'Certificate of Completion',
      holderName: 'आरव शर्मा',
      description:
        'has successfully completed 10 live yoga classes and 8.5 hours of mindful practice at ZenFlow.',
      issuedAt: '2026-12-01T08:30:00.000Z',
      metrics: { classes: 10, hours: 8.5, streak: 5 },
      metadata: { milestoneName: '10-Class Foundation' },
    },
    milestone: { id: 'm2', name: '10-Class Foundation', certificateTitle: 'Certificate of Completion' },
  },
  {
    filename: 'sample-punjabi.pdf',
    certificate: {
      code: 'ZF-PUNJABI345',
      title: 'Certificate of Completion',
      holderName: 'ਸਿਮਰਨ ਕੌਰ',
      description:
        'has maintained an uninterrupted 30-day yoga practice streak across 30 live classes (26 hours) at ZenFlow.',
      issuedAt: '2026-12-01T08:30:00.000Z',
      metrics: { classes: 30, hours: 26, streak: 30 },
      metadata: { milestoneName: '30-Day Streak' },
    },
    milestone: { id: 'm3', name: '30-Day Streak', certificateTitle: 'Certificate of Completion' },
  },
  {
    filename: 'sample-long-name.pdf',
    certificate: {
      code: 'ZF-LONGN34567',
      title: 'Certificate of Completion',
      holderName:
        'Dr. Chandrashekhar Venkatasubramanian-Rajagopalachari of Bengaluru Sanctuary',
      description:
        'has achieved the 100-Class Dedicated milestone, completing 100 live yoga classes and 102 hours of practice at ZenFlow.',
      issuedAt: '2026-12-01T08:30:00.000Z',
      metrics: { classes: 100, hours: 102, streak: 21 },
      metadata: { milestoneName: '100-Class Dedicated' },
    },
    milestone: { id: 'm4', name: '100-Class Dedicated', certificateTitle: 'Certificate of Completion' },
  },
]

const template = {
  id: 'tpl-default',
  version: 1,
  name: 'ZenFlow Classic Ivory',
  issuerName: 'ZenFlow Yoga',
  signerName: 'Meera Kapoor',
  signerTitle: 'Head of Practice, ZenFlow',
  layout: DEFAULT_LAYOUT,
}

fs.mkdirSync(outputDir, { recursive: true })

for (const sample of SAMPLES) {
  const result = await generateCertificatePdf({
    certificate: sample.certificate,
    milestone: sample.milestone,
    template,
    baseUrl: 'http://localhost:5173',
  })
  const dest = path.join(outputDir, sample.filename)
  fs.writeFileSync(dest, result.pdfBuffer)
  console.log(`${sample.filename}: ${result.sizeBytes} bytes, sha256=${result.sha256.slice(0, 12)}`)
}
