import { getActiveKeyConfig } from '../modules/onboarding/onboarding.crypto.js'

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  NEXT_PUBLIC_RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
  NEXT_PUBLIC_APP_URL: process.env.CLIENT_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:5173',
  ENABLE_ONBOARDING: process.env.ENABLE_ONBOARDING !== 'false',
  ENABLE_ONBOARDING_AI_WELCOME: process.env.ENABLE_ONBOARDING_AI_WELCOME === 'true',
  TRIAL_PLAN_SLUG: (process.env.TRIAL_PLAN_SLUG || 'free-trial-7d').trim(),
  TRIAL_DAYS: Math.max(1, Number.parseInt(process.env.TRIAL_DAYS || '7', 10) || 7),
  TRIAL_CREDITS: Math.max(1, Number.parseInt(process.env.TRIAL_CREDITS || '5', 10) || 5),
}

if (env.NODE_ENV !== 'production' && env.RAZORPAY_KEY_ID && !env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
  throw new Error('Live Razorpay credentials are not allowed outside production. Use an rzp_test_ key ID.')
}

// Validate onboarding encryption key configuration at startup
getActiveKeyConfig(process.env)

export { env }
