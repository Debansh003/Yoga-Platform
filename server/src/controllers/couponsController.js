import { z } from 'zod'
import prisma from '../config/prisma.js'
import { validateCoupon } from '../services/couponsService.js'

const validateCouponSchema = z.object({
  code: z.string().trim().min(1, 'Coupon code is required'),
  planId: z.string().min(1, 'Plan ID is required'),
})

export async function validateCouponCode(req, res) {
  try {
    if (!req.dbUser) {
      return res.status(401).json({
        error: 'Please sign in to validate promo codes.',
      })
    }

    const parsed = validateCouponSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid coupon request.',
      })
    }

    const plan = await prisma.plan.findUnique({
      where: { id: parsed.data.planId },
    })

    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' })
    }

    const result = await validateCoupon({
      code: parsed.data.code,
      planId: plan.id,
      userId: req.dbUser.id,
      // Plan.priceInr is stored in paise in the Prisma schema.
      grossAmountPaise: plan.priceInr,
    })

    return res.status(200).json({
      success: true,
      valid: true,
      ...result,
    })
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message })
    }

    console.error('Coupon validation error:', error)
    return res.status(500).json({ error: 'Unable to validate promo code.' })
  }
}
