import { CheckCircle2, Lock, Sparkles } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'

export default function SummaryStep({ answers }) {
  const { t } = useI18n()

  const expLabel = answers.experienceLevel
    ? t(`onboarding.exp.${answers.experienceLevel.toLowerCase()}.label`)
    : '—'

  const goalsText =
    answers.goals?.length > 0
      ? answers.goals.map((g) => t(`onboarding.goals.${g}.label`)).join(', ')
      : t('onboarding.summary.flexibleTimes')

  const stylesText =
    answers.preferredStyles?.length > 0
      ? answers.preferredStyles.map((s) => t(`onboarding.styles.${s}.label`)).join(', ')
      : t('onboarding.summary.allStyles')

  const timesText =
    answers.preferredTimes?.length > 0
      ? answers.preferredTimes.map((item) => t(`onboarding.schedule.times.${item}.label`)).join(', ')
      : t('onboarding.summary.flexibleTimes')

  const rows = [
    { label: t('onboarding.summary.experience'), value: expLabel },
    { label: t('onboarding.summary.goals'), value: goalsText },
    { label: t('onboarding.summary.styles'), value: stylesText },
    { label: t('onboarding.summary.schedule'), value: timesText },
    {
      label: t('onboarding.summary.weeklyGoal'),
      value: t('onboarding.weeklyGoal.sessionsLabel', { count: answers.weeklyGoal || 3 }),
    },
    {
      label: t('onboarding.summary.locale'),
      value: `${(answers.timezone || 'Asia/Kolkata').replaceAll('_', ' ')} • ${(answers.locale || 'en').toUpperCase()}`,
    },
  ]

  if (answers.hasLimitations) {
    rows.splice(2, 0, {
      label: t('onboarding.summary.limitations'),
      value: t('onboarding.summary.limitationsProtected'),
      privateBadge: true,
    })
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[22px] border border-border bg-surface divide-y divide-border shadow-sm dark:shadow-none overflow-hidden">
        {rows.map((row) => (
          <div key={row.label} className="px-4 py-3.5 flex items-start justify-between gap-4">
            <span className="text-xs font-medium text-muted shrink-0">{row.label}</span>
            <span className="text-xs sm:text-sm font-semibold text-text text-right inline-flex items-center gap-1.5">
              {row.privateBadge && <Lock size={13} className="text-primary" />}
              {row.value}
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-[18px] border border-primary/30 bg-primary-tint/50 p-4 flex items-start gap-3">
        <Sparkles size={18} className="shrink-0 text-primary mt-0.5" />
        <div className="space-y-1 text-xs text-text">
          <p className="font-semibold flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-primary" />
            {t('welcome.eyebrow')}
          </p>
          <p className="text-muted">{t('onboarding.summary.subtitle')}</p>
        </div>
      </div>
    </div>
  )
}
