import crypto from 'node:crypto'
import { AppError } from '../../lib/errors.js'

const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12
const KEY_BYTES = 32
const AAD = Buffer.from('zenflow:onboarding:limitations', 'utf8')

function decodeKeyMaterial(rawKey, label) {
  if (!rawKey || typeof rawKey !== 'string') {
    throw new AppError(
      `${label} is missing. Set a 32-byte hex or base64 encryption key.`,
      500,
      'ENCRYPTION_KEY_MISSING',
    )
  }

  const trimmed = rawKey.trim()
  let buf
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    buf = Buffer.from(trimmed, 'hex')
  } else {
    buf = Buffer.from(trimmed, 'base64')
  }

  if (buf.length !== KEY_BYTES) {
    throw new AppError(
      `${label} must decode to exactly ${KEY_BYTES} bytes.`,
      500,
      'ENCRYPTION_KEY_INVALID',
    )
  }

  return buf
}

export function getActiveKeyConfig(env = process.env) {
  const version = String(env.ONBOARDING_ENCRYPTION_KEY_VERSION || '1').trim() || '1'
  let rawKey = env.ONBOARDING_ENCRYPTION_KEY

  if (!rawKey && env.NODE_ENV !== 'production') {
    // Deterministic dev-only fallback derived from SUPABASE_URL/DATABASE_URL or fixed dev seed
    // so local dev/test works without secrets while production strictly requires ONBOARDING_ENCRYPTION_KEY.
    const seed = env.DATABASE_URL || env.SUPABASE_URL || 'zenflow-local-dev-onboarding-key'
    rawKey = crypto.createHash('sha256').update(`dev-onboarding:${seed}`).digest('hex')
  }

  const key = decodeKeyMaterial(rawKey, 'ONBOARDING_ENCRYPTION_KEY')
  return { version, key }
}

function getKeyForVersion(version, env = process.env) {
  const active = getActiveKeyConfig(env)
  if (String(version) === active.version) {
    return active.key
  }

  const previousRaw = env.ONBOARDING_ENCRYPTION_PREVIOUS_KEYS
  if (previousRaw) {
    let parsed
    try {
      parsed = JSON.parse(previousRaw)
    } catch {
      throw new AppError(
        'ONBOARDING_ENCRYPTION_PREVIOUS_KEYS must be valid JSON.',
        500,
        'ENCRYPTION_KEY_INVALID',
      )
    }
    if (parsed && typeof parsed === 'object' && parsed[version]) {
      return decodeKeyMaterial(parsed[version], `ONBOARDING_ENCRYPTION_PREVIOUS_KEYS[${version}]`)
    }
  }

  throw new AppError(
    `Encryption key version ${version} is not configured.`,
    500,
    'ENCRYPTION_KEY_VERSION_MISSING',
  )
}

export function encryptLimitations(limitations, env = process.env) {
  if (limitations == null) return null

  const categories = Array.isArray(limitations.categories)
    ? limitations.categories.filter(Boolean)
    : []
  const otherText = typeof limitations.otherText === 'string' ? limitations.otherText.trim() : ''

  if (categories.length === 0 && !otherText) {
    return null
  }

  const { version, key } = getActiveKeyConfig(env)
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

export function decryptLimitations(envelope, env = process.env) {
  if (!envelope || typeof envelope !== 'string') return null

  const parts = envelope.split(':')
  if (parts.length !== 4 || !parts[0].startsWith('v')) {
    throw new AppError('Invalid encrypted limitations format.', 500, 'LIMITATIONS_DECRYPT_FAILED')
  }

  const version = parts[0].slice(1)
  const iv = Buffer.from(parts[1], 'base64')
  const authTag = Buffer.from(parts[2], 'base64')
  const ciphertext = Buffer.from(parts[3], 'base64')
  const key = getKeyForVersion(version, env)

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

export function hashTrialIdentifier(identifierType, rawValue, env = process.env) {
  if (!rawValue || typeof rawValue !== 'string') return null
  const normalized =
    identifierType === 'email'
      ? rawValue.trim().toLowerCase()
      : rawValue.replace(/[^\d+]/g, '').trim()

  if (!normalized) return null

  const { key } = getActiveKeyConfig(env)
  return crypto
    .createHmac('sha256', key)
    .update(`trial:${identifierType}:${normalized}`)
    .digest('hex')
}
