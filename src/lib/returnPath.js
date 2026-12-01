export function validateReturnPath(rawPath, fallback = '/dashboard') {
  if (typeof rawPath !== 'string') return fallback
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith('/')) return fallback
  if (trimmed.startsWith('//')) return fallback
  if (trimmed.includes('\\')) return fallback
  if (/[\r\n\0]/.test(trimmed)) return fallback
  const beforeQuery = trimmed.split(/[?#]/)[0]
  if (beforeQuery.includes(':')) return fallback
  return trimmed
}
