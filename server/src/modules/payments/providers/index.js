import { env } from '../../../lib/env.js'
import { PaymentError } from '../../../lib/errors.js'
import { RazorpayProvider } from './razorpay.provider.js'

let defaultPaymentProvider = null

export function getPaymentProvider() {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new PaymentError('Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the server .env.', 503, 'PAYMENT_PROVIDER_NOT_CONFIGURED')
  }
  if (!defaultPaymentProvider) {
    defaultPaymentProvider = new RazorpayProvider({
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET,
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
      environment: env.NODE_ENV,
    })
  }
  return defaultPaymentProvider
}

export * from './payment-provider.interface.js'
export * from './razorpay.signature.js'
export * from './razorpay.provider.js'
