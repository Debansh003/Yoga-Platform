import prisma from '../config/prisma.js'

const SUPPORTED_DURATIONS = new Set([30, 90, 180, 365])
const MAX_REASON_LENGTH = 500
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

function requestError(message, statusCode) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

async function handleAdminMembershipGrant(req, res, prismaClient) {
  const { planId, durationDays, reason } = req.body || {}

  if (typeof planId !== 'string' || !planId.trim()) {
    return res.status(400).json({ error: 'A planId is required.' })
  }
  if (!SUPPORTED_DURATIONS.has(durationDays)) {
    return res.status(400).json({ error: 'durationDays must be 30, 90, 180, or 365.' })
  }
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > MAX_REASON_LENGTH) {
    return res.status(400).json({ error: `reason must be a non-empty string of at most ${MAX_REASON_LENGTH} characters.` })
  }

  const userId = req.params.id
  if (typeof userId !== 'string' || !userId.trim()) {
    return res.status(400).json({ error: 'A target user ID is required.' })
  }

  const now = new Date()
  const currentPeriodEnd = new Date(now.getTime() + durationDays * DAY_IN_MILLISECONDS)

  try {
    const subscription = await prismaClient.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, deletedAt: true },
      })
      if (!user || user.deletedAt) {
        throw requestError('An active target user was not found.', 404)
      }

      const plan = await tx.plan.findUnique({
        where: { id: planId.trim() },
        select: { id: true, name: true, isActive: true, credits: true },
      })
      if (!plan) throw requestError('Plan not found.', 404)
      if (!plan.isActive) throw requestError('This plan is inactive and cannot be granted.', 409)

      const activeSubscription = await tx.subscription.findFirst({
        where: {
          userId,
          status: { in: ['ACTIVE', 'TRIALING'] },
          currentPeriodEnd: { gt: now },
        },
        select: { id: true },
      })
      if (activeSubscription) {
        throw requestError('This user already has an active membership. No new membership was created.', 409)
      }

      const created = await tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          status: 'ACTIVE',
          provider: 'MANUAL',
          currentPeriodStart: now,
          currentPeriodEnd,
          creditsRemaining: plan.credits,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        },
        include: { plan: { select: { id: true, name: true, type: true, credits: true } } },
      })

      await tx.subscriptionEvent.create({
        data: {
          subscriptionId: created.id,
          userId,
          type: 'CREATED',
          toPlanId: plan.id,
          paymentId: null,
          metadata: {
            reason: reason.trim(),
            grantType: 'COMPLIMENTARY',
            administeredBy: req.dbUser.id,
            durationDays,
          },
        },
      })

      return { user, subscription: created }
    }, { isolationLevel: 'Serializable' })

    return res.status(201).json({
      success: true,
      user: { id: subscription.user.id, email: subscription.user.email },
      subscription: {
        id: subscription.subscription.id,
        status: subscription.subscription.status,
        provider: subscription.subscription.provider,
        plan: subscription.subscription.plan,
        currentPeriodStart: subscription.subscription.currentPeriodStart.toISOString(),
        currentPeriodEnd: subscription.subscription.currentPeriodEnd.toISOString(),
        creditsRemaining: subscription.subscription.creditsRemaining,
      },
    })
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    if (error.code === 'P2034') {
      return res.status(409).json({ error: 'Membership state changed during this grant. Refresh and try again.' })
    }
    console.error('POST /api/admin/users/:id/membership error:', error)
    return res.status(500).json({ error: 'Unable to grant membership.' })
  }
}

export function createAdminMembershipGrantHandler(prismaClient) {
  return function grantAdminMembership(req, res) {
    return handleAdminMembershipGrant(req, res, prismaClient)
  }
}

export const grantAdminMembership = createAdminMembershipGrantHandler(prisma)
