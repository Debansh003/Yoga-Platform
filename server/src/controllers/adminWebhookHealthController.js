import prisma from '../config/prisma.js'

/**
 * GET /api/admin/health/webhooks
 *
 * Admin authorization must be applied by the Express router before this
 * controller (authenticateSupabaseUser + requireRole('ADMIN')).
 */
export async function getAdminWebhookHealth(req, res, next) {
  try {
    const now = new Date()
    const past24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const past30Minutes = new Date(now.getTime() - 30 * 60 * 1000)

    const [events, failed24hCount, lastEvent, stuckPendingCount] =
      await Promise.all([
        prisma.webhookEvent.findMany({
          where: { provider: 'razorpay' },
          orderBy: { createdAt: 'desc' },
          take: 40,
        }),
        prisma.webhookEvent.count({
          where: {
            provider: 'razorpay',
            error: { not: null },
            createdAt: { gte: past24Hours },
          },
        }),
        prisma.webhookEvent.findFirst({
          where: { provider: 'razorpay' },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        }),
        prisma.payment.count({
          where: {
            status: 'PENDING',
            createdAt: { lte: past30Minutes },
          },
        }),
      ])

    let healthStatus = 'healthy'
    if (failed24hCount > 5 || stuckPendingCount > 3) {
      healthStatus = 'critical'
    } else if (failed24hCount > 0 || stuckPendingCount > 0) {
      healthStatus = 'warning'
    }

    // Matches RazorpayProvider.getMode(): test-prefixed key IDs are TEST.
    const providerMode = process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_')
      ? 'TEST'
      : 'LIVE'

    return res.status(200).json({
      gateway: {
        provider: 'Razorpay',
        mode: providerMode,
        status: healthStatus,
        lastReceivedAt: lastEvent?.createdAt?.toISOString() || null,
        failedEvents24h: failed24hCount,
        stuckPendingPayments: stuckPendingCount,
      },
      events: events.map((event) => ({
        id: event.id,
        eventId: event.eventId,
        type: event.type,
        processedAt: event.processedAt?.toISOString() || null,
        error: event.error,
        createdAt: event.createdAt.toISOString(),
        payload: event.payload,
      })),
    })
  } catch (error) {
    return next(error)
  }
}
