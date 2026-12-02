const maxRenderAttempts = Number.parseInt(
  process.env.CERTIFICATE_MAX_RENDER_ATTEMPTS || '5',
  10,
)

const publicAppUrl = (
  process.env.PUBLIC_APP_URL ||
  process.env.CLIENT_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'http://localhost:5173'
).replace(/\/+$/, '')

if (!/^https?:\/\/.+/.test(publicAppUrl)) {
  throw new Error('PUBLIC_APP_URL (or CLIENT_URL) must be a valid http(s) URL.')
}
if (!Number.isInteger(maxRenderAttempts) || maxRenderAttempts < 1 || maxRenderAttempts > 20) {
  throw new Error('CERTIFICATE_MAX_RENDER_ATTEMPTS must be an integer between 1 and 20.')
}

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  NEXT_PUBLIC_RAZORPAY_KEY_ID:
    process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
  NEXT_PUBLIC_APP_URL: publicAppUrl,
  PUBLIC_APP_URL: publicAppUrl,
  SUPABASE_URL: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  CERTIFICATE_MAX_RENDER_ATTEMPTS: maxRenderAttempts,
}

if (
  env.NODE_ENV !== 'production' &&
  env.RAZORPAY_KEY_ID &&
  !env.RAZORPAY_KEY_ID.startsWith('rzp_test_')
) {
  throw new Error(
    'Live Razorpay credentials are not allowed outside production. Use an rzp_test_ key ID.',
  )
}

export { env }
