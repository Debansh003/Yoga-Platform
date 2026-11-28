
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  X,
  ArrowRight,
} from 'lucide-react'

export default function StatusBanners({
  emailVerified,
  trialEndsInDays,
  paymentFailed,
  isPaused,
  creditsRemaining,
}) {
  const [dismissed, setDismissed] = useState({})

  useEffect(() => {
    try {
      const stored = localStorage.getItem('zenflow_dismissed_banners')

      if (stored) {
        setDismissed(JSON.parse(stored))
      }
    } catch {
      // Ignore unavailable or invalid local storage.
    }
  }, [])

  function handleDismiss(id) {
    const updated = {
      ...dismissed,
      [id]: Date.now(),
    }

    setDismissed(updated)

    try {
      localStorage.setItem(
        'zenflow_dismissed_banners',
        JSON.stringify(updated)
      )
    } catch {
      // Ignore unavailable local storage.
    }
  }

  function isStillDismissed(id) {
    const timestamp = dismissed[id]

    if (!timestamp) return false

    const hours = (Date.now() - timestamp) / (1000 * 60 * 60)

    return hours < 24
  }

  const banners = []

  // 1. Payment failed — critical, cannot dismiss.
  if (paymentFailed) {
    banners.push({
      id: 'payment_failed',
      type: 'critical',
      title:
        'Your last membership payment failed. Please update your payment method to maintain class access.',
      actionLabel: 'Update Payment',
      actionHref: '/dashboard/membership#billing',
      dismissible: false,
    })
  }

  // 2. Email not verified — warning.
  if (
    emailVerified === false &&
    !isStillDismissed('email_unverified')
  ) {
    banners.push({
      id: 'email_unverified',
      type: 'warning',
      title:
        'Your email address is not yet verified. Please verify to ensure you receive booking confirmations.',
      actionLabel: 'Verify Email',
      actionHref: '/dashboard/settings#security',
      dismissible: true,
    })
  }

  // 3. Subscription paused.
  if (isPaused) {
    banners.push({
      id: 'sub_paused',
      type: 'info',
      title:
        'Your yoga subscription is currently paused. Resume anytime to book live sessions.',
      actionLabel: 'Resume Membership',
      actionHref: '/dashboard/membership',
      dismissible: false,
    })
  }

  // 4. Trial ending within three days.
  if (
    trialEndsInDays !== null &&
    trialEndsInDays !== undefined &&
    trialEndsInDays <= 3 &&
    trialEndsInDays >= 0 &&
    !isStillDismissed('trial_ending')
  ) {
    banners.push({
      id: 'trial_ending',
      type: 'warning',
      title: `Your free trial ends ${
        trialEndsInDays === 0
          ? 'today'
          : `in ${trialEndsInDays} day(s)`
      }. Choose a plan to continue your practice.`,
      actionLabel: 'Choose Plan',
      actionHref: '/dashboard/membership#plans',
      dismissible: true,
    })
  }

  // 5. Fewer than two remaining credits.
  if (
    creditsRemaining !== null &&
    creditsRemaining !== undefined &&
    creditsRemaining < 2 &&
    creditsRemaining >= 0 &&
    !isStillDismissed('low_credits')
  ) {
    banners.push({
      id: 'low_credits',
      type: 'info',
      title: `You have ${creditsRemaining} class credit${
        creditsRemaining === 1 ? '' : 's'
      } left. Top up credits for uninterrupted practice.`,
      actionLabel: 'Buy Credits',
      actionHref: '/dashboard/membership#credits',
      dismissible: true,
    })
  }

  if (banners.length === 0) return null

  return (
    <div className="space-y-2 mb-6">
      {banners.map((banner) => {
        const Icon =
          banner.type === 'critical'
            ? AlertCircle
            : banner.type === 'warning'
              ? AlertTriangle
              : Clock

        const styles =
          banner.type === 'critical'
            ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200'
            : banner.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200'
              : 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-200'

        const iconStyles =
          banner.type === 'critical'
            ? 'text-rose-600 dark:text-rose-400'
            : banner.type === 'warning'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-blue-600 dark:text-blue-400'

        return (
          <div
            key={banner.id}
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium border ${styles}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`w-4 h-4 shrink-0 ${iconStyles}`}
              />

              <span className="truncate">{banner.title}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {banner.actionHref && (
                <Link
                  to={banner.actionHref}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:opacity-80 transition-opacity"
                >
                  <span>{banner.actionLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}

              {banner.dismissible && (
                <button
                  type="button"
                  onClick={() => handleDismiss(banner.id)}
                  className="opacity-60 hover:opacity-100 p-0.5 ml-1"
                  aria-label="Dismiss banner"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
