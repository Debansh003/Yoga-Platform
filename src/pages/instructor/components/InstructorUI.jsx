import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  LoaderCircle,
  Radio,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import Modal from '../../../components/ui/Modal'

export function Page({
  eyebrow = 'TEACHING WORKSPACE',
  title,
  description,
  icon: Icon,
  actions,
  children,
}) {
  return (
    <div className="w-full space-y-6 text-text">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          {Icon && (
            <div className="w-11 h-11 rounded-2xl bg-primary-tint text-primary flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
              <Icon size={21} />
            </div>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-primary mb-1">
                {eyebrow}
              </p>
            )}
            <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-text tracking-tight">
              {title}
            </h1>
            {description && (
              <p className="mt-1 max-w-2xl text-sm text-muted leading-relaxed">{description}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </header>

      {children}

      <footer className="pt-5 border-t border-border-hairline flex flex-col sm:flex-row justify-between gap-2 text-xs text-muted">
        <p>ZenFlow Instructor Studio</p>
        <p>Guide with clarity, warmth, and steady presence.</p>
      </footer>
    </div>
  )
}

export function Panel({ title, description, icon: Icon, actions, children, className = '' }) {
  return (
    <section
      className={`rounded-[22px] border border-border bg-surface p-5 sm:p-6 shadow-sm dark:shadow-none ${className}`}
    >
      {(title || description || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {Icon && (
              <span className="mt-0.5 w-8 h-8 rounded-xl bg-primary-tint text-primary flex items-center justify-center shrink-0">
                <Icon size={16} />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="font-heading text-lg font-semibold text-text leading-snug">
                  {title}
                </h2>
              )}
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

const BUTTON_VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover shadow-2xs',
  secondary: 'border border-border-subtle bg-surface text-text hover:bg-elevated',
  tint: 'bg-primary-tint text-primary hover:opacity-90',
  danger: 'border border-rose/30 bg-rose-tint text-rose hover:opacity-90',
  ghost: 'text-muted hover:text-text hover:bg-elevated',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  disabled,
  ...props
}) {
  const sizing =
    size === 'sm' ? 'px-3 py-1.5 text-xs rounded-xl' : 'px-4 py-2.5 text-sm rounded-[14px]'
  const style = BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${sizing} ${style} ${className}`}
      {...props}
    >
      {loading && <LoaderCircle size={15} className="animate-spin" />}
      {children}
    </button>
  )
}

export function Field({ label, icon: Icon, hint, className = '', ...props }) {
  return (
    <label className={`block space-y-1.5 text-sm font-medium text-text ${className}`}>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && <Icon size={13} className="text-primary" />}
        {label}
      </span>
      <input
        className="w-full rounded-[14px] border border-border-subtle bg-canvas/60 px-3.5 py-2.5 text-sm font-normal text-text placeholder:text-text-subtle outline-none transition-colors focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
        {...props}
      />
      {hint && <span className="block text-[11px] font-normal text-muted">{hint}</span>}
    </label>
  )
}

export function SelectField({ label, icon: Icon, children, className = '', ...props }) {
  return (
    <label className={`block space-y-1.5 text-sm font-medium text-text ${className}`}>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && <Icon size={13} className="text-primary" />}
        {label}
      </span>
      <select
        className="w-full rounded-[14px] border border-border-subtle bg-canvas/60 px-3.5 py-2.5 text-sm font-normal text-text outline-none transition-colors focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
        {...props}
      >
        {children}
      </select>
    </label>
  )
}

export function TextAreaField({ label, icon: Icon, hint, className = '', ...props }) {
  return (
    <label className={`block space-y-1.5 text-sm font-medium text-text ${className}`}>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && <Icon size={13} className="text-primary" />}
        {label}
      </span>
      <textarea
        className="w-full rounded-[14px] border border-border-subtle bg-canvas/60 p-3.5 text-sm font-normal text-text placeholder:text-text-subtle outline-none transition-colors focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
        {...props}
      />
      {hint && <span className="block text-[11px] font-normal text-muted">{hint}</span>}
    </label>
  )
}

export function Notice({ children, type = 'error', className = '' }) {
  if (!children) return null
  const isError = type === 'error'
  return (
    <div
      role="status"
      className={`mt-3 flex items-start gap-2.5 rounded-[14px] border p-3.5 text-sm ${
        isError
          ? 'border-rose/25 bg-rose-tint text-rose'
          : 'border-primary/25 bg-primary-tint text-primary'
      } ${className}`}
    >
      {isError ? (
        <AlertCircle size={17} className="shrink-0 mt-0.5" />
      ) : (
        <CheckCircle2 size={17} className="shrink-0 mt-0.5" />
      )}
      <span>{children}</span>
    </div>
  )
}

const STATUS_STYLES = {
  LIVE: { cls: 'bg-rose-tint text-rose border-rose/25', icon: Radio, pulse: true },
  SCHEDULED: { cls: 'bg-teal-tint text-teal border-teal/25', icon: Clock },
  COMPLETED: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  ATTENDED: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  PAID: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  ACTIVE: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  READY: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  LATE: { cls: 'bg-amber-tint text-amber border-amber/25', icon: Clock },
  PENDING: { cls: 'bg-amber-tint text-amber border-amber/25', icon: Clock },
  EXCUSED: { cls: 'bg-teal-tint text-teal border-teal/25', icon: CheckCircle2 },
  PROCESSING: { cls: 'bg-amber-tint text-amber border-amber/25', icon: LoaderCircle },
  CANCELLED: { cls: 'bg-elevated text-muted border-border', icon: XCircle },
  MISSED: { cls: 'bg-rose-tint text-rose border-rose/25', icon: XCircle },
  FAILED: { cls: 'bg-rose-tint text-rose border-rose/25', icon: XCircle },
  ARCHIVED: { cls: 'bg-elevated text-muted border-border', icon: XCircle },
}

export function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase()
  const cfg = STATUS_STYLES[key] || { cls: 'bg-elevated text-muted border-border', icon: null }
  const StatusIcon = cfg.icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cfg.cls}`}
    >
      {StatusIcon && (
        <StatusIcon size={12} className={cfg.pulse ? 'animate-pulse' : ''} />
      )}
      {label || status || '—'}
    </span>
  )
}

export function FilterTabs({ options, value, onChange }) {
  return (
    <div
      role="tablist"
      className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-canvas/70 p-1"
    >
      {options.map((opt) => {
        const active = value === opt.value
        const Icon = opt.icon
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              active
                ? 'bg-primary text-on-primary shadow-2xs'
                : 'text-muted hover:text-text hover:bg-surface/80'
            }`}
          >
            {Icon && <Icon size={13} />}
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                  active ? 'bg-white/20 text-on-primary' : 'bg-elevated text-muted'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function DataState({
  loading,
  error,
  empty,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Records will appear once studio activity is recorded.',
  emptyAction,
  onRetry,
}) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-sm text-muted">
        <LoaderCircle className="animate-spin text-primary" size={22} />
        <span>Loading studio data…</span>
      </div>
    )
  }
  if (error) {
    return (
      <div className="space-y-3 py-8 text-center">
        <Notice className="max-w-md mx-auto text-left">{error}</Notice>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            <RefreshCw size={15} /> Try again
          </Button>
        )}
      </div>
    )
  }
  if (empty) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="w-12 h-12 rounded-2xl bg-elevated text-muted flex items-center justify-center mb-3">
          <Inbox size={24} />
        </div>
        <p className="font-heading text-base font-semibold text-text">{emptyTitle}</p>
        <p className="mt-1 max-w-sm text-xs text-muted">{emptyDescription}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    )
  }
  return null
}

const TONE_CLASSES = {
  sage: 'bg-primary-tint text-primary',
  amber: 'bg-amber-tint text-amber',
  teal: 'bg-teal-tint text-teal',
  rose: 'bg-rose-tint text-rose',
}

export function Metric({ label, value, detail, trend, icon: Icon, tone = 'sage', to }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.sage
  const card = (
    <div
      className={`h-full rounded-[20px] border border-border bg-surface p-5 shadow-sm dark:shadow-none transition-all ${
        to ? 'hover:border-primary/50 hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneClass}`}>
          {Icon && <Icon size={19} />}
        </div>
        {trend && (
          <span className="rounded-full bg-elevated px-2.5 py-1 text-[11px] font-semibold text-muted">
            {trend}
          </span>
        )}
      </div>
      <p className="mt-4 font-heading text-2xl font-semibold text-text">{value ?? '—'}</p>
      <p className="mt-1 text-xs font-medium text-muted">{label}</p>
      {detail && <p className="mt-1.5 text-[11px] text-text-subtle">{detail}</p>}
    </div>
  )

  return to ? (
    <Link to={to} className="block h-full">
      {card}
    </Link>
  ) : (
    card
  )
}

export function DataTable({ columns, rows, emptyText = 'No records found.' }) {
  if (!rows?.length) {
    return <div className="py-8 text-center text-sm text-muted">{emptyText}</div>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] text-left text-sm">
        <thead>
          <tr className="border-b border-border-hairline text-[11px] uppercase tracking-wider text-text-subtle">
            {columns.map((column) => (
              <th key={column.key} className="px-3 py-3 font-semibold">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-hairline">
          {rows.map((row, index) => (
            <tr
              key={row.id ?? index}
              className="hover:bg-elevated/60 transition-colors"
            >
              {columns.map((column) => (
                <td key={column.key} className="px-3 py-3.5 text-text align-middle">
                  {column.render ? column.render(row) : (row[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
  children,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4">
        {description && <p className="text-sm text-muted leading-relaxed">{description}</p>}
        {children}
        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="button" variant={variant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function EmptyHint({ children }) {
  return (
    <p className="rounded-[14px] border border-border-hairline bg-elevated/70 p-4 text-sm leading-6 text-muted">
      {children}
    </p>
  )
}
