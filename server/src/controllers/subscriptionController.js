import prisma from '../config/prisma.js'

/**
 * Express equivalent of the original Next.js GET /api/me/subscription handler.
 * Requires authenticateSupabaseUser and requireRole middleware before this handler.
 */
export async function getMySubscription(req, res, database = prisma) {
  try {
    const dbUser = req.dbUser

    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const now = new Date()
    const activeSubscription = await database.subscription.findFirst({
      where: {
        userId: dbUser.id,
        status: { in: ['ACTIVE', 'TRIALING'] },
        currentPeriodEnd: { gt: now },
      },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    })
    const subscription = activeSubscription || await database.subscription.findFirst({
      where: { userId: dbUser.id },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    })

    if (!subscription) {
      return res.status(200).json({
        user: {
          id: dbUser.id,
          email: dbUser.email,
          name: dbUser.name,
        },
        subscription: null,
        plan: null,
        status: null,
        renewalDate: null,
        creditsRemaining: null,
        totalCredits: null,
        history: [],
      })
    }

    const renewalDate = subscription.currentPeriodEnd
    const isExpired = subscription.currentPeriodEnd <= now &&
      ['ACTIVE', 'TRIALING'].includes(subscription.status)
    const effectiveStatus = isExpired ? 'EXPIRED' : subscription.status
    const trialEndsInDays = subscription.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(subscription.trialEndsAt).getTime() - Date.now()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : null

    const planPayload = {
      id: subscription.plan.id,
      slug: subscription.plan.slug,
      name: subscription.plan.name,
      type: subscription.plan.type,
      priceInr: subscription.plan.priceInr,
      interval: subscription.plan.interval,
      credits: subscription.plan.credits,
      recordingAccessDays: subscription.plan.recordingAccessDays,
      features: subscription.plan.features,
    }

    return res.status(200).json({
      user: {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
      },
      subscription: {
        id: subscription.id,
        status: effectiveStatus,
        plan: planPayload,
        creditsRemaining: subscription.creditsRemaining,
        currentPeriodStart: subscription.currentPeriodStart.toISOString(),
        currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
      },
      history: (await database.subscription.findMany({
        where: { userId: dbUser.id },
        include: { plan: { select: { name: true, type: true, interval: true, priceInr: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      })).map((entry) => ({
        id: entry.id,
        status: entry.currentPeriodEnd <= now && ['ACTIVE', 'TRIALING'].includes(entry.status)
          ? 'EXPIRED'
          : entry.status,
        currentPeriodStart: entry.currentPeriodStart.toISOString(),
        currentPeriodEnd: entry.currentPeriodEnd.toISOString(),
        cancelAtPeriodEnd: entry.cancelAtPeriodEnd,
        plan: entry.plan,
      })),
      subscriptionId: subscription.id,
      plan: planPayload,
      status: effectiveStatus,
      renewalDate: renewalDate.toISOString(),
      creditsRemaining: subscription.creditsRemaining, // null for unlimited
      totalCredits: subscription.plan.credits, // null for unlimited
      isPaused: subscription.status === 'PAUSED',
      trialEndsInDays,
      failedPayment: subscription.failedPaymentCount > 0,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    })
  } catch (error) {
    console.error('GET /api/me/subscription error:', error)
    return res.status(500).json({ error: 'Unable to load subscription.' })
  }
}
