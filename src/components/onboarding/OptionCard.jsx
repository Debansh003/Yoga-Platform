import {
  Activity,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Dumbbell,
  Feather,
  FileText,
  Flame,
  Heart,
  HeartHandshake,
  HeartPulse,
  Leaf,
  Moon,
  Mountain,
  Shield,
  Sparkles,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  UserCheck,
  Waves,
  Wind,
  Zap,
} from 'lucide-react'

const ICONS = {
  Activity,
  CheckCircle2,
  Clock,
  Compass,
  Dumbbell,
  Feather,
  FileText,
  Flame,
  Heart,
  HeartHandshake,
  HeartPulse,
  Leaf,
  Moon,
  Mountain,
  Shield,
  Sparkles,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  UserCheck,
  Waves,
  Wind,
  Zap,
}

export default function OptionCard({
  id,
  name,
  type = 'radio',
  selected,
  onToggle,
  icon,
  label,
  description,
  compact = false,
}) {
  const Icon = ICONS[icon] || Leaf

  return (
    <label
      htmlFor={id}
      className={`group relative flex items-start gap-3.5 rounded-[20px] border cursor-pointer select-none transition-all duration-200 min-h-[44px] ${
        compact ? 'p-3.5' : 'p-4'
      } ${
        selected
          ? 'border-primary bg-primary-tint/60 shadow-sm dark:shadow-none'
          : 'border-border bg-surface hover:border-border-subtle hover:bg-elevated/70 shadow-xs dark:shadow-none'
      } focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-canvas`}
    >
      <input
        id={id}
        name={name}
        type={type}
        checked={selected}
        onChange={onToggle}
        className="sr-only"
      />

      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
          selected
            ? 'bg-primary text-on-primary'
            : 'bg-elevated text-primary border border-border'
        }`}
      >
        <Icon size={18} />
      </span>

      <span className="min-w-0 flex-1 pr-7">
        <span className="block font-heading text-sm sm:text-base font-semibold text-text leading-snug">
          {label}
        </span>
        {description && (
          <span className="mt-0.5 block text-xs text-muted leading-relaxed">
            {description}
          </span>
        )}
      </span>

      <span
        aria-hidden="true"
        className={`absolute right-3.5 top-3.5 flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
          selected
            ? 'border-primary bg-primary text-on-primary'
            : 'border-border-subtle bg-surface text-transparent'
        }`}
      >
        <Check size={14} strokeWidth={2.5} />
      </span>
    </label>
  )
}
