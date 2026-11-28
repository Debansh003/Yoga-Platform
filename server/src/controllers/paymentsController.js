import prisma from '../config/prisma.js'

/**
 * GET /api/payments
 * Returns the authenticated user's payment history.
 * Authentication and req.dbUser population are handled by the route middleware.
 */
export async function getMyPayments(req, res) {
  try {
    if (!req.dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required.' })
    }

    const requestedLimit = Number(req.query.limit)
    if (req.query.limit !== undefined &&
        (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 50)) {
      return res.status(400).json({ error: 'limit must be an integer between 1 and 50.' })
    }
    const limit = req.query.limit === undefined ? 20 : requestedLimit
    const cursor = req.query.cursor || undefined
    if (cursor !== undefined && (typeof cursor !== 'string' || cursor.length > 100)) {
      return res.status(400).json({ error: 'Invalid payment history cursor.' })
    }

    const payments = await prisma.payment.findMany({
      where: { userId: req.dbUser.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: cursor ? 1 : 0,
      ...(cursor ? { cursor: { id: cursor } } : {}),
      include: {
        plan: {
          select: {
            name: true,
            interval: true,
            type: true,
          },
        },
        refunds: {
          select: {
            amount: true,
            status: true,
            createdAt: true,
          },
        },
      },
    })

    return res.status(200).json({
      payments: payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount,
        taxAmount: payment.taxAmount,
        discountAmount: payment.discountAmount,
        currency: payment.currency,
        status: payment.status,
        method: payment.method,
        providerOrderId: payment.providerOrderId,
        paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
        createdAt: payment.createdAt.toISOString(),
        planName: payment.plan?.name || null,
        planInterval: payment.plan?.interval || 'NONE',
        refunds: payment.refunds,
      })),
    })
  } catch (error) {
    console.error('Get payment history error:', error)
    return res.status(500).json({ error: 'Unable to load payment history.' })
  }
}
