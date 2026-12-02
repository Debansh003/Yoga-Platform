import prisma from '../config/prisma.js'
import { getPaymentProvider } from '../services/paymentProvider.js'
import { QUIZ_STEP_IDS } from '../modules/onboarding/onboarding.config.js'

function computeMedian(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid]
}

export async function getAdminMetricsOverview(req, res) {
  try {
    const period = req.query.period || '30d'
    const now = new Date()
    let startDate = new Date(now)

    if (period === '7d') {
      startDate.setDate(now.getDate() - 7)
    } else if (period === 'year') {
      startDate = new Date(now.getFullYear(), 0, 1)
    } else {
      // Preserve the original 30d / MTD default behavior.
      startDate.setDate(now.getDate() - 30)
    }

    const past24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const past30Minutes = new Date(now.getTime() - 30 * 60 * 1000)

    // This adapter will be migrated together with the payment provider module.
    const providerMode = getPaymentProvider().getMode()

    const [
      totalUsersCount,
      newSignupsCount,
      activeSubscriptions,
      periodPayments,
      periodRefunds,
      recentAuditLogs,
      lastWebhook,
      failedWebhookCount24h,
      stuckPendingCount,
      pendingInstructorCount,
      activeStudentCount,
      approvedInstructorCount,
      activeClassCount,
      scheduledSessionCount,
      periodBookingCount,
      activationEvents,
      failedCertificateRendersCount,
      stalePendingCertificatesCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: startDate } } }),
      prisma.subscription.findMany({
        where: { status: { in: ['ACTIVE', 'TRIALING'] } },
        include: { plan: true },
      }),
      prisma.payment.findMany({
        where: {
          status: { in: ['SUCCEEDED', 'REFUNDED', 'PARTIALLY_REFUNDED'] },
          paidAt: { gte: startDate },
        },
        select: { amount: true, userId: true },
      }),
      prisma.refund.findMany({
        where: {
          status: 'PROCESSED',
          createdAt: { gte: startDate },
        },
        select: { amount: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { actor: { select: { name: true, email: true } } },
      }),
      prisma.webhookEvent.findFirst({
        where: { provider: 'razorpay' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.webhookEvent.count({
        where: {
          provider: 'razorpay',
          error: { not: null },
          createdAt: { gte: past24Hours },
        },
      }),
      prisma.payment.count({
        where: {
          status: 'PENDING',
          createdAt: { lte: past30Minutes },
        },
      }),
      prisma.instructorProfile.count({
        where: { approvalStatus: 'PENDING' },
      }),
      prisma.user.count({ where: { role: 'STUDENT', deletedAt: null } }),
      prisma.instructorProfile.count({
        where: {
          approvalStatus: 'APPROVED',
          isActive: true,
          user: { is: { deletedAt: null } },
        },
      }),
      prisma.yogaClass.count({ where: { isActive: true } }),
      prisma.classSession.count({ where: { status: 'SCHEDULED', startsAt: { gte: now } } }),
      prisma.booking.count({ where: { createdAt: { gte: startDate } } }),
      prisma.activationEvent.findMany({
        where: { createdAt: { gte: startDate } },
        select: { type: true, dedupeKey: true, metadata: true },
      }),
      prisma.certificate.count({ where: { renderStatus: 'FAILED' } }),
      prisma.certificate.count({
        where: {
          status: 'ISSUED',
          renderStatus: { in: ['PENDING', 'RENDERING'] },
          createdAt: { lte: new Date(now.getTime() - 15 * 60 * 1000) },
        },
      }),
    ])

    // The original handler fetches this count even though it does not expose it.
    void totalUsersCount

    const grossPaise = periodPayments.reduce((total, payment) => total + payment.amount, 0)
    const refundPaise = periodRefunds.reduce((total, refund) => total + refund.amount, 0)
    const netRevenueInr = Math.max(0, Math.round((grossPaise - refundPaise) / 100))

    let mrrPaise = 0
    let activePaidSubscribers = 0

    for (const subscription of activeSubscriptions) {
      if (subscription.status === 'ACTIVE' && subscription.plan.priceInr > 0) {
        activePaidSubscribers += 1
        if (subscription.plan.interval === 'MONTH') {
          mrrPaise += subscription.plan.priceInr
        } else if (subscription.plan.interval === 'YEAR') {
          mrrPaise += Math.round(subscription.plan.priceInr / 12)
        }
      }
    }

    const mrrInr = Math.round(mrrPaise / 100)
    const arpuInr = activePaidSubscribers > 0
      ? Math.round(mrrInr / activePaidSubscribers)
      : 0

    let gatewayStatusText = 'Normal'
    let gatewayAlertLevel = 'info'

    if (failedWebhookCount24h > 5 || stuckPendingCount > 3) {
      gatewayStatusText = 'Degraded'
      gatewayAlertLevel = 'critical'
    } else if (failedWebhookCount24h > 0 || stuckPendingCount > 0) {
      gatewayStatusText = 'Attention Needed'
      gatewayAlertLevel = 'warning'
    }

    const formatLastWebhook = lastWebhook?.createdAt
      ? `${Math.max(1, Math.round((Date.now() - new Date(lastWebhook.createdAt).getTime()) / 60000))}m ago`
      : 'None received yet'

    // Keep the original gateway alert calculation, even though its text is not
    // currently included in the response payload.
    void gatewayStatusText

    const eventCounts = {
      onboarding_started: 0,
      onboarding_completed: 0,
      onboarding_skipped: 0,
      trial_started: 0,
      first_booking_shown: 0,
      first_booking_made: 0,
      checklist_dismissed: 0,
    }
    const stepCounts = Object.fromEntries(QUIZ_STEP_IDS.map((stepId) => [stepId, 0]))
    const completionDurations = []

    for (const evt of activationEvents) {
      if (evt.type in eventCounts) {
        eventCounts[evt.type] += 1
      }
      if (evt.type === 'onboarding_step_completed' && evt.dedupeKey in stepCounts) {
        stepCounts[evt.dedupeKey] += 1
      }
      if (
        evt.type === 'onboarding_completed' &&
        typeof evt.metadata?.durationSec === 'number'
      ) {
        completionDurations.push(evt.metadata.durationSec)
      }
    }

    const steps = QUIZ_STEP_IDS.map((stepId, index) => {
      const count = stepCounts[stepId]
      const prevCount = index === 0 ? eventCounts.onboarding_started : stepCounts[QUIZ_STEP_IDS[index - 1]]
      const dropOffPercent =
        prevCount > 0 ? Math.max(0, Math.round(((prevCount - count) / prevCount) * 100)) : 0
      return {
        stepId,
        count,
        dropOffPercent,
      }
    })

    const funnel = {
      onboardingStarted: eventCounts.onboarding_started,
      onboardingCompleted: eventCounts.onboarding_completed,
      onboardingSkipped: eventCounts.onboarding_skipped,
      trialStarted: eventCounts.trial_started,
      firstBookingShown: eventCounts.first_booking_shown,
      firstBookingMade: eventCounts.first_booking_made,
      checklistDismissed: eventCounts.checklist_dismissed,
      medianCompletionSec: computeMedian(completionDurations),
      steps,
    }

    return res.status(200).json({
      kpis: {
        totalRevenue: netRevenueInr,
        mrr: mrrInr,
        mrrChange: null,
        activeMembers: activeSubscriptions.length,
        totalUsers: totalUsersCount,
        activeStudents: activeStudentCount,
        approvedInstructors: approvedInstructorCount,
        pendingApplications: pendingInstructorCount,
        activeClasses: activeClassCount,
        upcomingSessions: scheduledSessionCount,
        periodBookings: periodBookingCount,
        activeMembersChange: null,
        newSignups: newSignupsCount,
        newSignupsChange: null,
        trialConversion: null,
        trialConversionChange: null,
        monthlyChurn: null,
        monthlyChurnChange: null,
        arpu: arpuInr > 0 ? `₹${arpuInr.toLocaleString('en-IN')}` : null,
        arpuChange: null,
        attendanceRate: null,
        attendanceRateChange: null,
        classFillRate: null,
        classFillRateChange: null,
      },
      alerts: [
        {
          id: 'alert-gateway',
          type: gatewayAlertLevel,
          title: `Razorpay Gateway (${providerMode} MODE)`,
          description: `Last webhook: ${formatLastWebhook}. Failed events (24h): ${failedWebhookCount24h}. Stuck pending: ${stuckPendingCount}.`,
          href: '/admin/health',
        },
        {
          id: 'alert-instructors',
          type: pendingInstructorCount > 0 ? 'warning' : 'info',
          title: 'Instructor Applications',
          description: `${pendingInstructorCount} instructor application${pendingInstructorCount === 1 ? '' : 's'} pending review.`,
          href: '/admin/instructor-applications',
        },
        {
          id: 'alert-certificates',
          type:
            failedCertificateRendersCount > 0
              ? 'critical'
              : stalePendingCertificatesCount > 0
                ? 'warning'
                : 'info',
          title: 'Certificate PDF Worker',
          description:
            failedCertificateRendersCount > 0
              ? `${failedCertificateRendersCount} failed PDF render(s) need attention.`
              : stalePendingCertificatesCount > 0
                ? `${stalePendingCertificatesCount} certificate PDF(s) queued >15m.`
                : 'All issued certificate PDFs rendered cleanly.',
          href: '/admin/certificates',
        },
      ],
      recentAuditLogs: recentAuditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        entity: log.entity,
        actorEmail: log.actor?.email || 'System',
        timestamp: log.createdAt.toISOString(),
      })),
      funnel,
    })
  } catch (error) {
    console.error('GET /api/admin/metrics/overview error:', error)
    if (error?.statusCode === 401 || error?.statusCode === 403) {
      return res.status(error.statusCode).json({
        error: error.message || 'Authentication or authorization failed.',
        ...(error.code ? { code: error.code } : {}),
      })
    }
    return res.status(500).json({
      error: 'Failed to calculate platform metrics.',
    })
  }
}
