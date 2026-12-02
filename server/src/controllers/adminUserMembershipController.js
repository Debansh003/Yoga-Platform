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

function formatAdminSubscription(subscription, now = new Date()) {
  const status = ['ACTIVE', 'TRIALING'].includes(subscription.status) &&
    subscription.currentPeriodEnd <= now
    ? 'EXPIRED'
    : subscription.status

  return {
    id: subscription.id,
    status,
    currentPeriodStart: subscription.currentPeriodStart.toISOString(),
    currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
    eligibleForRevocation: ['ACTIVE', 'TRIALING'].includes(subscription.status) &&
      subscription.currentPeriodEnd > now,
    plan: {
      id: subscription.plan.id,
      name: subscription.plan.name,
      type: subscription.plan.type,
    },
  }
}

function sanitizeMembershipDiagnostic(value, studentId, seen = new WeakSet()) {
  if (typeof value === 'string') {
    let sanitized = value
      .replace(/\bBearer\s+\S+/gi, 'Bearer [REDACTED]')
      .replace(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s"']+/gi, '[REDACTED_DATABASE_URL]')
      .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    if (studentId) sanitized = sanitized.replaceAll(studentId, '[REDACTED_STUDENT_ID]')
    return sanitized
  }
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return '[Circular]'
  seen.add(value)
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeMembershipDiagnostic(item, studentId, seen))
  }

  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key,
    /authorization|cookie|token|secret|password|email|payment|card|phone/i.test(key)
      ? '[REDACTED]'
      : sanitizeMembershipDiagnostic(item, studentId, seen),
  ]))
}

async function handleAdminUserMemberships(req, res, database) {
  const userId = req?.params?.id
  if (typeof userId !== 'string' || !userId.trim()) {
    return res.status(400).json({ error: 'A target student ID is required.' })
  }

  let operation = 'load student record'
  try {
    const user = await database.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, deletedAt: true },
    })
    if (!user || user.deletedAt || user.role !== 'STUDENT') {
      return res.status(404).json({ error: 'An active student was not found.' })
    }

    operation = 'query student subscriptions'
    const now = new Date()
    const subscriptions = await database.subscription.findMany({
      where: { userId },
      include: { plan: { select: { id: true, name: true, type: true } } },
      orderBy: { createdAt: 'desc' },
    })

    operation = 'format subscription results'
    const memberships = subscriptions.map((subscription) => formatAdminSubscription(subscription, now))

    operation = 'send membership response'
    return res.status(200).json({
      user: { id: user.id, email: user.email },
      memberships,
    })
  } catch (error) {
    const diagnosticError = error instanceof Error ? error : new Error(String(error))
    console.error('[AdminMembershipFetch] Controller exception', {
      operation,
      name: sanitizeMembershipDiagnostic(diagnosticError.name, userId),
      message: sanitizeMembershipDiagnostic(diagnosticError.message, userId),
      code: sanitizeMembershipDiagnostic(diagnosticError.code, userId),
      meta: sanitizeMembershipDiagnostic(diagnosticError.meta, userId),
      stack: sanitizeMembershipDiagnostic(diagnosticError.stack, userId),
    })
    return res.status(500).json({ error: 'Unable to retrieve student memberships.' })
  }
}

export function createAdminUserMembershipsHandler(prismaClient) {
  return function getAdminUserMemberships(req, res) {
    return handleAdminUserMemberships(req, res, prismaClient)
  }
}

export const getAdminUserMemberships = createAdminUserMembershipsHandler(prisma)

export function createAdminMembershipRevokeHandler(prismaClient) {
  return async function revokeAdminMembership(req, res) {
    const userId = req.params.id
    const subscriptionId = req.params.subscriptionId
    const { reason } = req.body || {}

    if (typeof userId !== 'string' || !userId.trim()) {
      return res.status(400).json({ error: 'A target student ID is required.' })
    }
    if (typeof subscriptionId !== 'string' || !subscriptionId.trim()) {
      return res.status(400).json({ error: 'A subscription ID is required.' })
    }
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > MAX_REASON_LENGTH) {
      return res.status(400).json({ error: `reason must be a non-empty string of at most ${MAX_REASON_LENGTH} characters.` })
    }

    const now = new Date()
    try {
      const result = await prismaClient.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, email: true, role: true, deletedAt: true },
        })
        if (!user || user.deletedAt || user.role !== 'STUDENT') {
          throw requestError('An active student was not found.', 404)
        }

        const subscription = await tx.subscription.findFirst({
          where: { id: subscriptionId, userId },
          include: { plan: { select: { id: true, name: true, type: true } } },
        })
        if (!subscription) throw requestError('Membership not found for this student.', 404)
        if (!['ACTIVE', 'TRIALING'].includes(subscription.status) || subscription.currentPeriodEnd <= now) {
          throw requestError('This membership is no longer active and cannot be revoked.', 409)
        }

        const updated = await tx.subscription.updateMany({
          where: {
            id: subscription.id,
            userId,
            status: { in: ['ACTIVE', 'TRIALING'] },
            currentPeriodEnd: { gt: now },
          },
          data: { status: 'CANCELLED', cancelledAt: now, cancelAtPeriodEnd: false },
        })
        if (updated.count !== 1) {
          throw requestError('Membership state changed before it could be revoked. Refresh and try again.', 409)
        }

        await tx.subscriptionEvent.create({
          data: {
            subscriptionId: subscription.id,
            userId,
            type: 'CANCELLED',
            fromPlanId: subscription.planId,
            toPlanId: subscription.planId,
            paymentId: null,
            metadata: {
              reason: reason.trim(),
              action: 'ADMIN_REVOCATION',
              administeredBy: req.dbUser.id,
              previousStatus: subscription.status,
            },
          },
        })

        return { user, subscription: { ...subscription, status: 'CANCELLED' } }
      }, { isolationLevel: 'Serializable' })

      return res.status(200).json({
        success: true,
        user: { id: result.user.id, email: result.user.email },
        subscription: formatAdminSubscription(result.subscription, now),
      })
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
      if (error.code === 'P2034') {
        return res.status(409).json({ error: 'Membership state changed before it could be revoked. Refresh and try again.' })
      }
      console.error('POST /api/admin/users/:id/memberships/:subscriptionId/revoke failed:', error.code || error.name || 'UNKNOWN')
      return res.status(500).json({ error: 'Unable to revoke membership.' })
    }
  }
}

export const revokeAdminMembership = createAdminMembershipRevokeHandler(prisma)
