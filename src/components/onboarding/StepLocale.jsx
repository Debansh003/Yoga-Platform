import { Globe, Languages } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
]

export default function StepLocale({ stepConfig, value, onChange }) {
  const { t, setLocale } = useI18n()
  const locales = stepConfig?.locales || []
  const timezone = value?.timezone || 'Asia/Kolkata'
  const locale = value?.locale || 'en'

  const timezoneList = COMMON_TIMEZONES.includes(timezone)
    ? COMMON_TIMEZONES
    : [timezone, ...COMMON_TIMEZONES]

  function handleLocalePick(nextLocale) {
    setLocale(nextLocale, { sync: false })
    onChange({ timezone, locale: nextLocale })
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label
          htmlFor="onboarding-timezone"
          className="flex items-center gap-2 text-sm font-medium text-text"
        >
          <Globe size={16} className="text-primary" />
          {t('onboarding.locale.timezoneLabel')}
        </label>
        <select
          id="onboarding-timezone"
          value={timezone}
          onChange={(e) => onChange({ timezone: e.target.value, locale })}
          className="w-full min-h-[48px] rounded-[14px] border border-border-subtle bg-surface px-4 py-3 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {timezoneList.map((tz) => (
            <option key={tz} value={tz}>
              {tz.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-2.5 border-0 p-0 m-0">
        <legend className="flex items-center gap-2 text-sm font-medium text-text mb-2">
          <Languages size={16} className="text-primary" />
          {t('onboarding.locale.languageLabel')}
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {locales.map((item) => {
            const selected = locale === item.id
            return (
              <label
                key={item.id}
                htmlFor={`locale-${item.id}`}
                className={`min-h-[56px] flex flex-col items-center justify-center rounded-[16px] border px-4 py-3 cursor-pointer transition-all select-none focus-within:ring-2 focus-within:ring-primary ${
                  selected
                    ? 'border-primary bg-primary-tint/70 text-text shadow-sm dark:shadow-none'
                    : 'border-border bg-surface text-text hover:bg-elevated'
                }`}
              >
                <input
                  id={`locale-${item.id}`}
                  type="radio"
                  name="locale"
                  checked={selected}
                  onChange={() => handleLocalePick(item.id)}
                  className="sr-only"
                />
                <span className="font-heading text-sm font-semibold">{item.nativeLabel}</span>
                <span className="text-xs text-muted">{item.label}</span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
