import prisma from '../config/prisma.js'

/**
 * Express migration of GET /api/instructor/earnings.
 * Mount behind authenticateSupabaseUser and requireRole('INSTRUCTOR', 'ADMIN').
 * req.dbUser must contain the authenticated database user.
 */
export async function getInstructorEarnings(req, res) {
  try {
    const dbUser = req.dbUser

    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    let profile = await prisma.instructorProfile.findUnique({
      where: { userId: dbUser.id },
      select: {
        id: true,
        revenueSharePercent: true,
        payoutDetails: true,
        approvalStatus: true,
        isActive: true,
      },
    })

    if (!profile) {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }

    if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
      return res.status(403).json({
        error: `Instructor account is ${String(profile.approvalStatus).toLowerCase()}`,
      })
    }

    const instructorId = profile.id
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfYear = new Date(now.getFullYear(), 0, 1)

    const revShare = profile.revenueSharePercent || 50

    const payouts = await prisma.instructorPayout.findMany({
      where: { instructorId },
      orderBy: { createdAt: 'desc' },
    })

    const paidPayouts = payouts.filter((payout) => payout.status === 'PAID')
    const pendingPayouts = payouts.filter((payout) => payout.status === 'PENDING')
    const failedPayouts = payouts.filter((payout) => payout.status === 'FAILED')
    const paidTotal = paidPayouts.reduce((total, payout) => total + payout.amount, 0)
    const pendingTotal = pendingPayouts.reduce((total, payout) => total + payout.amount, 0)
    const thisMonthPayouts = paidPayouts.filter((payout) => payout.periodStart >= startOfMonth && payout.periodStart <= now)
    const yearToDatePayouts = paidPayouts.filter((payout) => payout.periodStart >= startOfYear && payout.periodStart <= now)
    const sumPayouts = (records) => records.reduce((total, payout) => total + payout.amount, 0)
    const thisMonthTotal = sumPayouts(thisMonthPayouts)
    const yearToDateTotal = sumPayouts(yearToDatePayouts)
    const allTimeTotal = paidTotal
    const failedTotal = failedPayouts.reduce((total, payout) => total + payout.amount, 0)

    return res.status(200).json({
      summary: {
        gross: null,
        platformFees: null,
        refunds: null,
        net: null,
        thisMonth: thisMonthTotal / 100,
        lastMonth: payouts
          .filter((payout) => {
            const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
            const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)
            return payout.status === 'PAID' && payout.periodStart >= startOfLastMonth && payout.periodStart <= endOfLastMonth
          })
          .reduce((total, payout) => total + payout.amount, 0) / 100,
        yearToDate: yearToDateTotal / 100,
        allTime: allTimeTotal / 100,
        pendingPayout: pendingTotal / 100,
        total: paidTotal / 100,
        pending: pendingTotal / 100,
        paid: paidTotal / 100,
        failed: failedTotal / 100,
        completedPayout: paidTotal / 100,
        currency: 'INR',
        earningsUnit: 'paise',
        allTimePaise: allTimeTotal,
        thisMonthPaise: thisMonthTotal,
        yearToDatePaise: yearToDateTotal,
        pendingPayoutPaise: pendingTotal,
        completedPayoutPaise: paidTotal,
        failedPayoutPaise: failedTotal,
        revenueSharePercent: revShare,
        payoutSchedule: 'Monthly on the 1st',
        hasPayoutDetails: Boolean(profile.payoutDetails),
        payoutDetailsMasked: profile.payoutDetails ? 'Payout details on file' : null,
      },
      payouts: payouts.map((payout) => ({
        id: payout.id,
        period: `${new Date(payout.periodStart).toLocaleDateString('en-IN', {
          month: 'short',
        })} ${new Date(payout.periodStart).getFullYear()}`,
        sessionsCount: payout.sessionsCount,
        amount: payout.amount / 100,
        status: payout.status,
        paidAt: payout.paidAt?.toISOString() || null,
        reference: payout.reference || null,
      })),
    })
  } catch (error) {
    console.error('Error in GET /api/instructor/earnings:', error)
    return res.status(500).json({ error: 'Failed to fetch earnings' })
  }
}
