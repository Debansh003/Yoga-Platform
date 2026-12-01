import crypto from 'node:crypto'
import { AppError } from '../../lib/errors.js'
import { ONBOARDING_SETTINGS } from './onboarding.config.js'

const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12
const KEY_BYTES = 32
const AAD = Buffer.from('zenflow:onboarding:limitations', 'utf8')

function decodeKeyMaterial(rawKey, label = 'encryption key') {
  if (Buffer.isBuffer(rawKey)) {
    if (rawKey.length !== KEY_BYTES) {
      throw new AppError(`${label} must be exactly ${KEY_BYTES} bytes.`, 500, 'ENCRYPTION_KEY_INVALID')
    }
    return rawKey
  }

  if (!rawKey || typeof rawKey !== 'string') {
    throw new AppError(`${label} is missing.`, 500, 'ENCRYPTION_KEY_MISSING')
  }

  const trimmed = rawKey.trim()
  const buf = /^[0-9a-fA-F]{64}$/.test(trimmed)
    ? Buffer.from(trimmed, 'hex')
    : Buffer.from(trimmed, 'base64')

  if (buf.length !== KEY_BYTES) {
    throw new AppError(`${label} must decode to exactly ${KEY_BYTES} bytes.`, 500, 'ENCRYPTION_KEY_INVALID')
  }

  return buf
}

/**
 * Derives the 32-byte AES-256-GCM key in code from existing server configuration
 * (without requiring separate onboarding encryption environment variables).
 */
export function getActiveKeyConfig(keyConfig = {}) {
  if (keyConfig?.key) {
    return {
      version: String(keyConfig.version || ONBOARDING_SETTINGS.encryptionKeyVersion || '1'),
      key: decodeKeyMaterial(keyConfig.key),
    }
  }

  const version = String(ONBOARDING_SETTINGS.encryptionKeyVersion || '1')
  const seedParts = [
    process.env.RAZORPAY_KEY_SECRET,
    process.env.ADMIN_BOOTSTRAP_TOKEN,
    process.env.DATABASE_URL,
    process.env.DIRECT_URL,
    process.env.SUPABASE_URL,
    'zenflow-onboarding-limitations-v1',
  ].filter(Boolean)

  const key = crypto
    .createHash('sha256')
    .update(`zenflow:onboarding:v${version}:${seedParts.join('|')}`)
    .digest()

  return { version, key }
}

function getKeyForVersion(version, keyConfig = {}) {
  const active = getActiveKeyConfig(keyConfig)
  if (String(version) === active.version) {
    return active.key
  }

  const prev = keyConfig?.previousKeys?.[String(version)]
  if (prev) {
    return decodeKeyMaterial(prev, `previousKeys[${version}]`)
  }

  throw new AppError(
    `Encryption key version ${version} is not configured.`,
    500,
    'ENCRYPTION_KEY_VERSION_MISSING',
  )
}

export function encryptLimitations(limitations, keyConfig = {}) {
  if (limitations == null) return null

  const categories = Array.isArray(limitations.categories)
    ? limitations.categories.filter(Boolean)
    : []
  const otherText = typeof limitations.otherText === 'string' ? limitations.otherText.trim() : ''

  if (categories.length === 0 && !otherText) {
    return null
  }

  const { version, key } = getActiveKeyConfig(keyConfig)
  const iv = crypto.randomBytes(IV_BYTES)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  cipher.setAAD(AAD)

  const plaintext = JSON.stringify({
    categories,
    ...(otherText ? { otherText } : {}),
  })
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  return `v${version}:${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`
}

export function decryptLimitations(envelope, keyConfig = {}) {
  if (!envelope || typeof envelope !== 'string') return null

  const parts = envelope.split(':')
  if (parts.length !== 4 || !parts[0].startsWith('v')) {
    throw new AppError('Invalid encrypted limitations format.', 500, 'LIMITATIONS_DECRYPT_FAILED')
  }

  const version = parts[0].slice(1)
  const iv = Buffer.from(parts[1], 'base64')
  const authTag = Buffer.from(parts[2], 'base64')
  const ciphertext = Buffer.from(parts[3], 'base64')
  const key = getKeyForVersion(version, keyConfig)

  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
    decipher.setAAD(AAD)
    decipher.setAuthTag(authTag)
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
    const parsed = JSON.parse(decrypted)
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      otherText: typeof parsed.otherText === 'string' ? parsed.otherText : '',
    }
  } catch {
    throw new AppError('Unable to decrypt limitations.', 500, 'LIMITATIONS_DECRYPT_FAILED')
  }
}

export function hashTrialIdentifier(identifierType, rawValue, keyConfig = {}) {
  if (!rawValue || typeof rawValue !== 'string') return null
  const normalized =
    identifierType === 'email'
      ? rawValue.trim().toLowerCase()
      : rawValue.replace(/[^\d+]/g, '').trim()

  if (!normalized) return null

  const { key } = getActiveKeyConfig(keyConfig)
  return crypto
    .createHmac('sha256', key)
    .update(`trial:${identifierType}:${normalized}`)
    .digest('hex')
}
