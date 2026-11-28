import prisma from '../config/prisma.js'

function csvCell(value) {
  const text = value == null ? '' : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

/**
 * GET /api/admin/payments
 * Express migration of src/app/api/admin/payments/route.ts.
 * Protect this handler with authenticateSupabaseUser and requireRole('ADMIN').
 */
export async function getAdminPayments(req, res) {
  try {
    const status = req.query.status
    const planId = req.query.planId
    const method = req.query.method
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const from = req.query.from
    const to = req.query.to
    const isExport = req.query.export === 'csv'

    const parsedPage = Number.parseInt(req.query.page, 10)
    const parsedPageSize = Number.parseInt(req.query.pageSize, 10)
    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1
    const pageSize = Math.min(
      Number.isFinite(parsedPageSize) && parsedPageSize > 0 ? parsedPageSize : 20,
      100
    )

    const where = {}

    if (status && status !== 'ALL') where.status = status
    if (planId && planId !== 'ALL') where.planId = planId
    if (method && method !== 'ALL') where.method = method

    if (from || to) {
      where.createdAt = {}
      if (from) {
        const fromDate = new Date(from)
        if (Number.isNaN(fromDate.getTime())) {
          return res.status(400).json({ error: 'Invalid from date.' })
        }
        where.createdAt.gte = fromDate
      }
      if (to) {
        const toDate = new Date(to)
        if (Number.isNaN(toDate.getTime())) {
          return res.status(400).json({ error: 'Invalid to date.' })
        }
        where.createdAt.lte = toDate
      }
    }

    if (search) {
      where.OR = [
        { providerOrderId: { contains: search, mode: 'insensitive' } },
        { providerPaymentId: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { user: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    if (isExport) {
      const allPayments = await prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 1000,
        include: {
          user: { select: { name: true, email: true } },
          plan: { select: { name: true } },
        },
      })

      const headers = [
        'Payment ID',
        'Date',
        'Customer Name',
        'Customer Email',
        'Plan',
        'Amount (INR)',
        'Status',
        'Method',
        'Razorpay Order ID',
        'Razorpay Payment ID',
      ]

      const rows = allPayments.map((payment) => [
        payment.id,
        payment.createdAt.toISOString(),
        payment.user?.name || '',
        payment.user?.email || '',
        payment.plan?.name || '',
        (payment.amount / 100).toFixed(2),
        payment.status,
        payment.method || 'card',
        payment.providerOrderId || '',
        payment.providerPaymentId || '',
      ])

      const csv = [headers, ...rows]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n')

      const dateStamp = new Date().toISOString().slice(0, 10)
      res.status(200)
      res.set({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename=zenflow_payments_${dateStamp}.csv`,
      })
      return res.send(csv)
    }

    const [payments, totalCount] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { id: true, name: true, email: true } },
          plan: { select: { id: true, name: true, interval: true } },
          refunds: true,
          couponRedemption: { include: { coupon: { select: { code: true } } } },
        },
      }),
      prisma.payment.count({ where }),
    ])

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
        providerPaymentId: payment.providerPaymentId,
        paidAt: payment.paidAt?.toISOString() || null,
        createdAt: payment.createdAt.toISOString(),
        user: payment.user,
        plan: payment.plan,
        refunds: payment.refunds,
        couponCode: payment.couponRedemption?.coupon?.code || null,
      })),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize) || 1,
      },
    })
  } catch (error) {
    console.error('GET /api/admin/payments error:', error)
    return res.status(500).json({ error: 'Failed to load payments.' })
  }
}
