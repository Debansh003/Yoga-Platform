import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import {
  decryptLimitations,
  encryptLimitations,
  hashTrialIdentifier,
} from './onboarding.crypto.js'

const keyV1 = crypto.randomBytes(32).toString('hex')
const keyV2 = crypto.randomBytes(32).toString('base64')

test('encrypts and decrypts limitations round-trip with AES-256-GCM', () => {
  const keyConfig = { key: keyV1, version: '1' }

  const input = {
    categories: ['back', 'knees', 'other'],
    otherText: 'Mild lower-back stiffness after sitting',
  }

  const envelope = encryptLimitations(input, keyConfig)
  assert.ok(envelope.startsWith('v1:'))
  assert.equal(envelope.includes('stiffness'), false)

  const decrypted = decryptLimitations(envelope, keyConfig)
  assert.deepEqual(decrypted, input)
})

test('supports key rotation using previousKeys in code configuration', () => {
  const envelopeV1 = encryptLimitations(
    { categories: ['pregnancy'] },
    { key: keyV1, version: '1' },
  )

  const decrypted = decryptLimitations(envelopeV1, {
    key: keyV2,
    version: '2',
    previousKeys: { 1: keyV1 },
  })
  assert.deepEqual(decrypted, { categories: ['pregnancy'], otherText: '' })
})

test('rejects tampered ciphertext/tag and normalizes trial identifier hashes', () => {
  const keyConfig = { key: keyV1, version: '1' }

  const envelope = encryptLimitations({ categories: ['wrists'] }, keyConfig)
  const parts = envelope.split(':')
  const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:AAAA`

  assert.throws(() => decryptLimitations(tampered, keyConfig), {
    code: 'LIMITATIONS_DECRYPT_FAILED',
  })

  const h1 = hashTrialIdentifier('email', '  Alice@Example.COM ', keyConfig)
  const h2 = hashTrialIdentifier('email', 'alice@example.com', keyConfig)
  assert.equal(h1, h2)
  assert.equal(h1.length, 64)
})
