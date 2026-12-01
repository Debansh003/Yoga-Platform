import { useI18n } from '../../hooks/useI18n'

export default function ProgressBar({ currentStep, totalSteps }) {
  const { t } = useI18n()
  const safeTotal = Math.max(1, totalSteps)
  const clampedCurrent = Math.min(Math.max(1, currentStep), safeTotal)
  const percent = Math.round((clampedCurrent / safeTotal) * 100)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold uppercase tracking-[0.2em] text-primary">
          {t('onboarding.stepCounter', { current: clampedCurrent, total: safeTotal })}
        </span>
        <span className="font-medium text-muted">
          {t('onboarding.progressLabel', { percent })}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t('onboarding.progressLabel', { percent })}
        className="h-2 w-full rounded-full bg-elevated border border-border overflow-hidden"
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
