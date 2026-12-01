import { useI18n } from '../../hooks/useI18n'
import OptionCard from './OptionCard'

export default function StepStyles({ stepConfig, value = [], onChange }) {
  const { t } = useI18n()
  const options = stepConfig?.options || []

  function toggleStyle(id) {
    if (value.includes(id)) {
      onChange(value.filter((item) => item !== id))
    } else {
      onChange([...value, id])
    }
  }

  return (
    <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-0 p-0 m-0">
      <legend className="sr-only">{t(stepConfig?.titleKey)}</legend>
      {options.map((opt) => (
        <OptionCard
          key={opt.id}
          id={`style-${opt.id}`}
          name="preferredStyles"
          type="checkbox"
          compact
          selected={value.includes(opt.id)}
          onToggle={() => toggleStyle(opt.id)}
          icon={opt.icon}
          label={t(opt.labelKey)}
          description={t(opt.descKey)}
        />
      ))}
    </fieldset>
  )
}
