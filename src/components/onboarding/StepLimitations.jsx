import { ShieldCheck } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'
import OptionCard from './OptionCard'

export default function StepLimitations({ stepConfig, value, onChange }) {
  const { t } = useI18n()
  const options = stepConfig?.options || []
  const categories = value?.categories || []
  const otherText = value?.otherText || ''

  function toggleCategory(id) {
    if (id === 'none') {
      const next = categories.includes('none') ? [] : ['none']
      onChange({ categories: next, otherText: '' })
      return
    }

    const withoutNone = categories.filter((c) => c !== 'none')
    const next = withoutNone.includes(id)
      ? withoutNone.filter((c) => c !== id)
      : [...withoutNone, id]

    onChange({
      categories: next,
      otherText: next.includes('other') ? otherText : '',
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-[14px] border border-border bg-elevated p-3.5 text-xs text-muted leading-relaxed">
        <ShieldCheck size={16} className="shrink-0 mt-0.5 text-primary" />
        <p>{t('onboarding.step.limitations.privacy')}</p>
      </div>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-0 p-0 m-0">
        <legend className="sr-only">{t(stepConfig?.titleKey)}</legend>
        {options.map((opt) => (
          <OptionCard
            key={opt.id}
            id={`lim-${opt.id}`}
            name="limitations"
            type="checkbox"
            compact
            selected={categories.includes(opt.id)}
            onToggle={() => toggleCategory(opt.id)}
            icon={opt.icon}
            label={t(opt.labelKey)}
            description={t(opt.descKey)}
          />
        ))}
      </fieldset>

      {categories.includes('other') && (
        <div className="space-y-1.5 pt-1">
          <label htmlFor="limitations-other" className="block text-xs font-medium text-text">
            {t('onboarding.step.limitations.otherLabel')}
          </label>
          <textarea
            id="limitations-other"
            rows={2}
            maxLength={300}
            value={otherText}
            onChange={(e) => onChange({ categories, otherText: e.target.value })}
            placeholder={t('onboarding.step.limitations.otherPlaceholder')}
            className="w-full rounded-[14px] border border-border-subtle bg-surface px-4 py-3 text-sm text-text placeholder:text-text-subtle focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      )}
    </div>
  )
}
