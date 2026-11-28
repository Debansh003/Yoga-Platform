import { z } from 'zod'
import { paymentsService } from '../services/paymentsService.js'
import { checkRateLimit } from '../middleware/rateLimit.js'

const CreateCheckoutSchema = z.object({
  planId: z.string().min(1, 'Plan ID is required'),
  promoCode: z.string().trim().max(30).optional().nullable(),
  billingInterval: z.enum(['NONE', 'MONTH', 'QUARTER', 'YEAR']).optional(),
})

const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1, 'razorpay_order_id is required'),
  razorpay_payment_id: z.string().min(1, 'razorpay_payment_id is required'),
  razorpay_signature: z.string().min(1, 'razorpay_signature is required'),
})

const FailPaymentSchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().optional().nullable(),
  failureReason: z.string().optional().nullable(),
})

export async function createCheckout(req, res, next) {
  try {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Please sign in to subscribe to a yoga plan.' })
    }

    checkRateLimit(`checkout:${req.dbUser.id}`, 10, 60_000)
    const input = CreateCheckoutSchema.parse(req.body)
    const checkoutData = await paymentsService.createCheckout({
      userId: req.dbUser.id,
      planId: input.planId,
      promoCode: input.promoCode,
      billingInterval: input.billingInterval,
    })

    return res.status(200).json({ success: true, ...checkoutData })
  } catch (error) {
    return next(error)
  }
}

export async function verifyCheckoutPayment(req, res, next) {
  try {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Please sign in to verify your payment.' })
    }

    checkRateLimit(`verify:${req.dbUser.id}`, 20, 60_000)
    const input = VerifyPaymentSchema.parse(req.body)
    const result = await paymentsService.verifyPayment({
      userId: req.dbUser.id,
      orderId: input.razorpay_order_id,
      paymentId: input.razorpay_payment_id,
      signature: input.razorpay_signature,
    })

    return res.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}

export async function markCheckoutFailed(req, res, next) {
  try {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' })
    }

    const input = FailPaymentSchema.parse(req.body)
    const result = await paymentsService.markPaymentFailed({
      userId: req.dbUser.id,
      orderId: input.orderId,
      paymentId: input.paymentId,
      failureReason: input.failureReason,
    })
    return res.status(200).json(result)
  } catch (error) {
    return next(error)
  }
}
