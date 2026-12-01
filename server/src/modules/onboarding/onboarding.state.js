import { ALL_PROGRESS_STEPS } from './onboarding.config.js'

export function validateReturnPath(rawPath, fallback = '/dashboard') {
  if (typeof rawPath !== 'string') return fallback
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith('/')) return fallback
  if (trimmed.startsWith('//')) return fallback
  if (trimmed.includes('\\')) return fallback
  if (/[\r\n\0]/.test(trimmed)) return fallback
  // Prevent scheme-like paths such as /http: or protocol smuggling
  const beforeQuery = trimmed.split(/[?#]/)[0]
  if (beforeQuery.includes(':')) return fallback
  return trimmed
}

export function computeUserState({
  user,
  authUser,
  progress = null,
  subscription = null,
  bookingsCount = 0,
  welcomeDismissed = false,
  featureFlags = {},
  now = new Date(),
}) {
  const onboardingEnabled = featureFlags.onboardingEnabled !== false
  const role = user?.role || 'STUDENT'
  const emailVerified = Boolean(authUser?.email_confirmed_at || user?.emailVerified)

  const subActive = Boolean(
    subscription &&
      ['ACTIVE', 'TRIALING'].includes(subscription.status) &&
      (!subscription.currentPeriodEnd || new Date(subscription.currentPeriodEnd) > now),
  )
  const hasActiveTrial = Boolean(subActive && subscription?.status === 'TRIALING')
  const hasActivePaidPlan = Boolean(
    subActive &&
      subscription?.plan?.type !== 'TRIAL' &&
      (subscription?.plan?.priceInr ?? 0) > 0,
  )

  const trialEndsAt = subscription?.trialEndsAt || user?.trialEndsAt || null
  const trialEndsInDays = trialEndsAt
    ? Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : null

  const creditsRemaining = subActive ? subscription?.creditsRemaining ?? null : 0
  const hasBookedClass = Boolean(user?.firstBookingAt) || Number(bookingsCount || 0) > 0

  const progressStatus = progress?.status || (user?.onboardingCompleted ? 'COMPLETED' : 'IN_PROGRESS')
  const onboardingCompleted =
    Boolean(user?.onboardingCompleted) ||
    progressStatus === 'COMPLETED' ||
    progressStatus === 'SKIPPED'

  const rawStep = progress?.currentStep || 'welcome'
  const currentStep = ALL_PROGRESS_STEPS.includes(rawStep) ? rawStep : 'welcome'

  let stage
  let redirectTo

  if (role === 'ADMIN') {
    stage = 'READY'
    redirectTo = '/admin'
  } else if (role === 'INSTRUCTOR') {
    stage = 'READY'
    redirectTo = '/instructor'
  } else if (!emailVerified) {
    stage = 'UNVERIFIED'
    redirectTo = '/verify-email'
  } else if (onboardingEnabled && !onboardingCompleted && !hasActivePaidPlan) {
    stage = 'ONBOARDING'
    redirectTo = '/onboarding'
  } else if (onboardingEnabled && !hasBookedClass && !hasActivePaidPlan && !welcomeDismissed) {
    stage = 'WELCOME_BOOKING'
    redirectTo = '/welcome'
  } else {
    stage = 'READY'
    redirectTo = '/dashboard'
  }

  let banner = null
  if (role === 'STUDENT') {
    if (!emailVerified) {
      banner = {
        type: 'email_unverified',
        severity: 'warning',
        ctaHref: '/verify-email',
      }
    } else if ((subscription?.failedPaymentCount || 0) > 0) {
      banner = {
        type: 'payment_failed',
        severity: 'danger',
        ctaHref: '/dashboard/membership',
      }
    } else if (subscription?.status === 'PAUSED') {
      banner = {
        type: 'sub_paused',
        severity: 'warning',
        ctaHref: '/dashboard/membership',
      }
    } else if (hasActiveTrial && trialEndsInDays !== null && trialEndsInDays <= 2) {
      banner = {
        type: 'trial_ending',
        severity: 'info',
        daysLeft: trialEndsInDays,
        ctaHref: '/dashboard/membership',
      }
    } else if (
      subActive &&
      creditsRemaining !== null &&
      creditsRemaining > 0 &&
      creditsRemaining <= 2
    ) {
      banner = {
        type: 'low_credits',
        severity: 'info',
        creditsRemaining,
        ctaHref: '/dashboard/schedule',
      }
    }
  }

  const checklistItems = [
    { id: 'verify_email', done: emailVerified, href: '/verify-email' },
    {
      id: 'complete_quiz',
      done: progressStatus === 'COMPLETED',
      skipped: progressStatus === 'SKIPPED',
      href: '/onboarding?retake=1',
    },
    {
      id: 'book_first_class',
      done: hasBookedClass,
      href: hasBookedClass ? '/dashboard/bookings' : '/welcome',
    },
  ]

  const allChecklistDone = checklistItems.every((item) => item.done)
  const checklistVisible =
    role === 'STUDENT' &&
    onboardingEnabled &&
    !user?.checklistDismissedAt &&
    !allChecklistDone

  return {
    stage,
    redirectTo,
    flags: {
      emailVerified,
      canBook: emailVerified,
      onboardingEnabled,
      onboardingCompleted,
      onboardingSkipped: progressStatus === 'SKIPPED',
      hasActivePlan: subActive,
      hasActivePaidPlan,
      hasActiveTrial,
      hasBookedClass,
      welcomeDismissed: Boolean(welcomeDismissed),
      checklistDismissed: Boolean(user?.checklistDismissedAt),
      needsQuizFromChecklist: hasActivePaidPlan && !onboardingCompleted,
    },
    onboarding: {
      status: progressStatus,
      currentStep,
      flowVersion: progress?.flowVersion || 1,
    },
    trial: {
      active: hasActiveTrial,
      startedAt: user?.trialStartedAt || null,
      endsAt: trialEndsAt,
      daysRemaining: trialEndsInDays,
      creditsRemaining,
    },
    banner,
    checklist: {
      visible: checklistVisible,
      completedCount: checklistItems.filter((item) => item.done).length,
      totalCount: checklistItems.length,
      items: checklistItems,
    },
  }
}
