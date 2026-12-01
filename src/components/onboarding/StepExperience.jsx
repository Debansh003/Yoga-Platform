import { useI18n } from '../../hooks/useI18n'
import OptionCard from './OptionCard'

export default function StepExperience({ stepConfig, value, onChange }) {
  const { t } = useI18n()
  const options = stepConfig?.options || []

  return (
    <fieldset className="space-y-3 border-0 p-0 m-0">
      <legend className="sr-only">{t(stepConfig?.titleKey)}</legend>
      {options.map((opt) => (
        <OptionCard
          key={opt.id}
          id={`exp-${opt.id}`}
          name="experienceLevel"
          type="radio"
          selected={value === opt.id}
          onToggle={() => onChange(opt.id)}
          icon={opt.icon}
          label={t(opt.labelKey)}
          description={t(opt.descKey)}
        />
      ))}
    </fieldset>
  )
}
