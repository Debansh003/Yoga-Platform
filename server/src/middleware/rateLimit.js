const buckets = new Map()

export function checkRateLimit(key, limit = 10, windowMs = 60_000) {
  const now = Date.now()
  const current = buckets.get(key)
  if (!current || now >= current.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  if (current.count >= limit) {
    const error = new Error('Too many requests. Please try again later.')
    error.statusCode = 429
    error.code = 'RATE_LIMITED'
    throw error
  }
  current.count += 1
}

setInterval(() => {
  const now = Date.now()
  for (const [key, value] of buckets) if (now >= value.resetAt) buckets.delete(key)
}, 60_000).unref()
