import { useI18n } from '../../hooks/useI18n'

export default function StepWeeklyGoal({ stepConfig, value = 3, onChange }) {
  const { t } = useI18n()
  const min = stepConfig?.min ?? 1
  const max = stepConfig?.max ?? 7
  const choices = Array.from({ length: max - min + 1 }, (_, i) => min + i)

  const hintKey =
    value <= 2
      ? 'onboarding.weeklyGoal.hintLight'
      : value <= 4
        ? 'onboarding.weeklyGoal.hintSteady'
        : 'onboarding.weeklyGoal.hintCommitted'

  return (
    <div className="space-y-5">
      <fieldset className="border-0 p-0 m-0">
        <legend className="sr-only">{t(stepConfig?.titleKey)}</legend>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
          {choices.map((count) => {
            const selected = value === count
            return (
              <label
                key={count}
                htmlFor={`weekly-goal-${count}`}
                className={`min-h-[56px] flex flex-col items-center justify-center rounded-[16px] border cursor-pointer transition-all select-none focus-within:ring-2 focus-within:ring-primary ${
                  selected
                    ? 'border-primary bg-primary text-on-primary shadow-sm dark:shadow-none'
                    : 'border-border bg-surface text-text hover:bg-elevated'
                }`}
              >
                <input
                  id={`weekly-goal-${count}`}
                  type="radio"
                  name="weeklyGoal"
                  checked={selected}
                  onChange={() => onChange(count)}
                  className="sr-only"
                />
                <span className="font-heading text-xl font-bold">{count}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="rounded-[20px] border border-border bg-surface p-4 flex items-center justify-between gap-3">
        <div>
          <p className="font-heading text-base font-semibold text-text">
            {t('onboarding.weeklyGoal.sessionsLabel', { count: value })}
          </p>
          <p className="text-xs text-muted mt-0.5">{t(hintKey)}</p>
        </div>
      </div>
    </div>
  )
}
