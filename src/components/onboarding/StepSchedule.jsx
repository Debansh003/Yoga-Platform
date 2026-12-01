import { useI18n } from '../../hooks/useI18n'
import OptionCard from './OptionCard'

export default function StepSchedule({ stepConfig, value, onChange }) {
  const { t } = useI18n()
  const timeOptions = stepConfig?.timeOptions || []
  const dayOptions = stepConfig?.dayOptions || []
  const preferredTimes = value?.preferredTimes || []
  const preferredDays = value?.preferredDays || []

  function toggleTime(id) {
    const next = preferredTimes.includes(id)
      ? preferredTimes.filter((item) => item !== id)
      : [...preferredTimes, id]
    onChange({ preferredTimes: next, preferredDays })
  }

  function toggleDay(dayId) {
    const next = preferredDays.includes(dayId)
      ? preferredDays.filter((item) => item !== dayId)
      : [...preferredDays, dayId]
    onChange({ preferredTimes, preferredDays: next })
  }

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3 border-0 p-0 m-0">
        <legend className="text-xs font-bold uppercase tracking-[0.18em] text-muted mb-2.5">
          {t('onboarding.schedule.timesLegend')}
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {timeOptions.map((opt) => (
            <OptionCard
              key={opt.id}
              id={`time-${opt.id}`}
              name="preferredTimes"
              type="checkbox"
              compact
              selected={preferredTimes.includes(opt.id)}
              onToggle={() => toggleTime(opt.id)}
              icon={opt.icon}
              label={t(opt.labelKey)}
              description={t(opt.descKey)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="border-0 p-0 m-0">
        <legend className="text-xs font-bold uppercase tracking-[0.18em] text-muted mb-2.5">
          {t('onboarding.schedule.daysLegend')}
        </legend>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {dayOptions.map((day) => {
            const selected = preferredDays.includes(day.id)
            return (
              <label
                key={day.id}
                htmlFor={`day-${day.id}`}
                className={`min-h-[44px] flex items-center justify-center rounded-[14px] border text-xs sm:text-sm font-semibold cursor-pointer transition-colors select-none focus-within:ring-2 focus-within:ring-primary ${
                  selected
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-border bg-surface text-text hover:bg-elevated'
                }`}
              >
                <input
                  id={`day-${day.id}`}
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleDay(day.id)}
                  className="sr-only"
                />
                {t(day.labelKey)}
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
