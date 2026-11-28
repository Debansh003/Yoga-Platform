import prisma from '../config/prisma.js'

/**
 * GET /api/admin/coupons
 * Express migration of src/app/api/admin/coupons/route.ts.
 * Authorization is applied by the Express router (authenticateSupabaseUser + requireRole('ADMIN')).
 */
export async function getAdminCoupons(req, res) {
  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            redemptions: true,
          },
        },
        plans: {
          select: { name: true },
        },
      },
    })

    return res.status(200).json({
      coupons: coupons.map((coupon) => ({
        id: coupon.id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        maxRedemptions: coupon.maxRedemptions,
        perUserLimit: coupon.perUserLimit,
        redemptionsCount: coupon._count.redemptions,
        validFrom: coupon.validFrom.toISOString(),
        validTo: coupon.validTo?.toISOString() || null,
        isActive: coupon.isActive,
        applicablePlans: coupon.plans.map((plan) => plan.name),
      })),
    })
  } catch (error) {
    console.error('GET /api/admin/coupons error:', error)
    return res.status(500).json({ error: 'Failed to load coupons.' })
  }
}

export async function createAdminCoupon(req, res) {
    try {
      const body = req.body || {}
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
      if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return res.status(400).json({ error: 'Coupon code must contain 3-40 uppercase letters, numbers, underscores, or hyphens.' })
      if (!['PERCENT', 'FIXED'].includes(body.discountType)) return res.status(400).json({ error: 'Invalid discount type.' })
      const discountValue = Number(body.discountValue)
      if (!Number.isInteger(discountValue) || (body.discountType === 'PERCENT' ? discountValue < 1 || discountValue > 100 : discountValue < 1)) {
        return res.status(400).json({ error: 'Invalid discount value.' })
      }
      const perUserLimit = body.perUserLimit === undefined ? 1 : Number(body.perUserLimit)
      if (!Number.isInteger(perUserLimit) || perUserLimit < 1) return res.status(400).json({ error: 'Per-user limit must be a positive integer.' })
      if (body.maxRedemptions !== undefined && body.maxRedemptions !== null) {
        const maxRedemptions = Number(body.maxRedemptions)
        if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1) return res.status(400).json({ error: 'Maximum redemptions must be a positive integer.' })
      }

      const validFrom = body.validFrom ? new Date(body.validFrom) : new Date()
      const validTo = body.validTo ? new Date(body.validTo) : null
      if (Number.isNaN(validFrom.getTime()) || (validTo && Number.isNaN(validTo.getTime())) || (validTo && validTo <= validFrom)) {
        return res.status(400).json({ error: 'Invalid coupon validity range.' })
      }
      if (body.minAmount !== undefined && body.minAmount !== null && (!Number.isInteger(Number(body.minAmount)) || Number(body.minAmount) < 0)) {
        return res.status(400).json({ error: 'Minimum amount must be a non-negative integer in paise.' })
      }

      const planIds = Array.isArray(body.planIds) ? [...new Set(body.planIds)].filter((id) => typeof id === 'string' && id) : []
      if (planIds.length) {
        const planCount = await prisma.plan.count({ where: { id: { in: planIds } } })
        if (planCount !== planIds.length) return res.status(400).json({ error: 'One or more applicable plans are invalid.' })
      }

      const result = await prisma.$transaction(async (tx) => {
        const coupon = await tx.coupon.create({
          data: {
            code,
            description: typeof body.description === 'string' ? body.description.trim() : null,
            discountType: body.discountType,
            discountValue,
            maxRedemptions: body.maxRedemptions === undefined || body.maxRedemptions === null ? null : Number(body.maxRedemptions),
            perUserLimit,
            minAmount: body.minAmount === undefined || body.minAmount === null ? null : Number(body.minAmount),
            validFrom,
            validTo,
            isActive: body.isActive !== false,
            ...(planIds.length ? { plans: { connect: planIds.map((id) => ({ id })) } } : {}),
          },
        })
        await tx.auditLog.create({
          data: {
            actorId: req.dbUser.id,
            action: 'admin.coupon_create',
            entity: 'Coupon',
            entityId: coupon.id,
            metadata: { code, discountType: body.discountType, discountValue, planIds },
          },
        })
        return coupon
      })
      return res.status(201).json({ success: true, coupon: result })
    } catch (error) {
      if (error?.code === 'P2002') return res.status(409).json({ error: 'A coupon with this code already exists.' })
      console.error('POST /api/admin/coupons error:', error)
      return res.status(500).json({ error: 'Unable to create coupon.' })
    }
  }

export async function updateAdminCoupon(req, res) {
    try {
      const body = req.body || {}
      const existing = await prisma.coupon.findUnique({ where: { id: req.params.id } })
      if (!existing) return res.status(404).json({ error: 'Coupon not found.' })

      const allowed = {}
      if (body.description !== undefined) allowed.description = typeof body.description === 'string' ? body.description.trim() : null
      if (body.isActive !== undefined) {
        if (typeof body.isActive !== 'boolean') return res.status(400).json({ error: 'isActive must be a boolean.' })
        allowed.isActive = body.isActive
      }
      if (body.validTo !== undefined) {
        allowed.validTo = body.validTo ? new Date(body.validTo) : null
        if (allowed.validTo && Number.isNaN(allowed.validTo.getTime())) return res.status(400).json({ error: 'Invalid coupon expiry.' })
      }

      const result = await prisma.$transaction(async (tx) => {
        const updated = await tx.coupon.update({ where: { id: existing.id }, data: allowed })
        await tx.auditLog.create({
          data: {
            actorId: req.dbUser.id,
            action: 'admin.coupon_update',
            entity: 'Coupon',
            entityId: existing.id,
            metadata: { previousStatus: existing.isActive ? 'ACTIVE' : 'INACTIVE', newStatus: updated.isActive ? 'ACTIVE' : 'INACTIVE' },
          },
        })
        return updated
      })
      return res.status(200).json({ success: true, coupon: result })
    } catch (error) {
      console.error('PATCH /api/admin/coupons/:id error:', error)
      return res.status(500).json({ error: 'Unable to update coupon.' })
    }
}
