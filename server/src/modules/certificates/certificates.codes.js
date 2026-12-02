import crypto from 'node:crypto'

/**
 * Unambiguous uppercase alphanumeric alphabet (excludes 0, O, 1, I, L).
 */
export const CERTIFICATE_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CERTIFICATE_CODE_LENGTH = 10
export const CERTIFICATE_CODE_PREFIX = 'ZF-'

const CERTIFICATE_CODE_REGEX = /^ZF-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/
const ALPHABET_LEN = CERTIFICATE_CODE_ALPHABET.length
const UNBIASED_BYTE_LIMIT = Math.floor(256 / ALPHABET_LEN) * ALPHABET_LEN

/**
 * Generates an unguessable certificate verification code in `ZF-XXXXXXXXXX` format.
 */
export function generateCertificateCode() {
  let suffix = ''
  while (suffix.length < CERTIFICATE_CODE_LENGTH) {
    const chunk = crypto.randomBytes(16)
    for (const byte of chunk) {
      if (byte >= UNBIASED_BYTE_LIMIT) continue
      suffix += CERTIFICATE_CODE_ALPHABET[byte % ALPHABET_LEN]
      if (suffix.length === CERTIFICATE_CODE_LENGTH) break
    }
  }
  return `${CERTIFICATE_CODE_PREFIX}${suffix}`
}

export function isValidCertificateCodeFormat(code) {
  return typeof code === 'string' && CERTIFICATE_CODE_REGEX.test(code.trim().toUpperCase())
}

export async function generateUniqueCertificateCode(existsFn, maxRetries = 6) {
  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    const candidate = generateCertificateCode()
    const taken = await existsFn(candidate)
    if (!taken) return candidate
  }
  throw new Error('Failed to generate a unique certificate code after multiple attempts')
}

/**
 * Replaces ASCII / Latin-1 control characters with spaces without using `no-control-regex`.
 */
function stripControlChars(value) {
  let out = ''
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code < 32 || (code >= 127 && code <= 159)) {
      out += ' '
    } else {
      out += value[i]
    }
  }
  return out
}

/**
 * Normalizes and sanitizes holder names so control characters cannot corrupt PDFs or snapshots.
 */
export function sanitizeHolderName(rawName, fallback = 'ZenFlow Practitioner') {
  if (typeof rawName !== 'string') return fallback
  const stripped = stripControlChars(rawName).replace(/\s+/g, ' ').trim()
  if (!stripped) return fallback
  return stripped.slice(0, 120)
}

/**
 * Renders milestone description templates with `{name}`, `{count}`, `{hours}`, `{streak}`, and `{milestone}`.
 */
export function renderCertificateBody(bodyTemplate, variables = {}) {
  const template =
    typeof bodyTemplate === 'string' && bodyTemplate.trim()
      ? bodyTemplate.trim()
      : 'has successfully completed {count} live yoga classes and {hours} hours of mindful practice at ZenFlow.'

  const replacements = {
    name: String(variables.name ?? 'ZenFlow Practitioner'),
    count: String(variables.count ?? 0),
    hours: String(variables.hours ?? 0),
    streak: String(variables.streak ?? 0),
    milestone: String(variables.milestone ?? 'Practice Milestone'),
  }

  return stripControlChars(
    template.replace(/\{(name|count|hours|streak|milestone)\}/g, (_, key) => replacements[key]),
  )
    .replace(/\s+/g, ' ')
    .trim()
}
