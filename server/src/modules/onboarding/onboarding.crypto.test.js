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
  const env = {
    NODE_ENV: 'production',
    ONBOARDING_ENCRYPTION_KEY: keyV1,
    ONBOARDING_ENCRYPTION_KEY_VERSION: '1',
  }

  const input = {
    categories: ['back', 'knees', 'other'],
    otherText: 'Mild lower-back stiffness after sitting',
  }

  const envelope = encryptLimitations(input, env)
  assert.ok(envelope.startsWith('v1:'))
  assert.equal(envelope.includes('stiffness'), false)

  const decrypted = decryptLimitations(envelope, env)
  assert.deepEqual(decrypted, input)
})

test('supports key rotation using ONBOARDING_ENCRYPTION_PREVIOUS_KEYS', () => {
  const envV1 = {
    NODE_ENV: 'production',
    ONBOARDING_ENCRYPTION_KEY: keyV1,
    ONBOARDING_ENCRYPTION_KEY_VERSION: '1',
  }
  const envelopeV1 = encryptLimitations({ categories: ['pregnancy'] }, envV1)

  const envV2 = {
    NODE_ENV: 'production',
    ONBOARDING_ENCRYPTION_KEY: keyV2,
    ONBOARDING_ENCRYPTION_KEY_VERSION: '2',
    ONBOARDING_ENCRYPTION_PREVIOUS_KEYS: JSON.stringify({ 1: keyV1 }),
  }

  const decrypted = decryptLimitations(envelopeV1, envV2)
  assert.deepEqual(decrypted, { categories: ['pregnancy'], otherText: '' })
})

test('rejects tampered ciphertext/tag and normalizes trial identifier hashes', () => {
  const env = {
    NODE_ENV: 'production',
    ONBOARDING_ENCRYPTION_KEY: keyV1,
    ONBOARDING_ENCRYPTION_KEY_VERSION: '1',
  }

  const envelope = encryptLimitations({ categories: ['wrists'] }, env)
  const parts = envelope.split(':')
  const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:AAAA`

  assert.throws(() => decryptLimitations(tampered, env), {
    code: 'LIMITATIONS_DECRYPT_FAILED',
  })

  const h1 = hashTrialIdentifier('email', '  Alice@Example.COM ', env)
  const h2 = hashTrialIdentifier('email', 'alice@example.com', env)
  assert.equal(h1, h2)
  assert.equal(h1.length, 64)
})
