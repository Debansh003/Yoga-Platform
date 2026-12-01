import { Link } from 'react-router-dom'
import { AlertCircle, AlertTriangle, ArrowRight, Clock } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'
import { useUserState } from '../../hooks/useUserState'

export default function StateBanner() {
  const { t } = useI18n()
  const { userState } = useUserState()
  const banner = userState?.banner

  if (!banner) return null

  const Icon =
    banner.severity === 'danger'
      ? AlertCircle
      : banner.severity === 'warning'
        ? AlertTriangle
        : Clock

  const toneClasses =
    banner.severity === 'danger'
      ? 'border-rose bg-rose-tint text-text'
      : banner.severity === 'warning'
        ? 'border-amber bg-amber-tint text-text'
        : 'border-teal bg-teal-tint text-text'

  let message = ''
  let ctaLabel = t('banner.upgradeCta')
  if (banner.type === 'email_unverified') {
    message = t('banner.email_unverified')
    ctaLabel = t('banner.verifyCta')
  } else if (banner.type === 'trial_ending') {
    message = t('banner.trial_ending', { days: banner.daysLeft ?? 0 })
  } else if (banner.type === 'low_credits') {
    message = t('banner.low_credits', { credits: banner.creditsRemaining ?? 0 })
  } else if (banner.type === 'payment_failed') {
    message = 'Your last membership payment failed. Update your payment method to keep access.'
  } else if (banner.type === 'sub_paused') {
    message = 'Your membership is currently paused. Resume anytime to book classes.'
  }

  if (!message) return null

  return (
    <div
      role="status"
      className={`mb-4 flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-xs sm:text-sm font-medium ${toneClasses}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon size={16} className="shrink-0" />
        <span className="truncate">{message}</span>
      </div>

      {banner.ctaHref && (
        <Link
          to={banner.ctaHref}
          className="shrink-0 inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:opacity-80"
        >
          <span>{ctaLabel}</span>
          <ArrowRight size={14} />
        </Link>
      )}
    </div>
  )
}
