import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  LoaderCircle,
  PauseCircle,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import Modal from '../../../components/ui/Modal'

export function Page({
  eyebrow = 'ADMIN CONSOLE',
  title,
  description,
  icon: Icon,
  action,
  actions,
  children,
}) {
  const rightSlot = actions || action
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
              <p className="mt-1 max-w-3xl text-sm text-muted leading-relaxed">{description}</p>
            )}
          </div>
        </div>
        {rightSlot && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">{rightSlot}</div>
        )}
      </header>

      {children}

      <footer className="pt-5 border-t border-border-hairline flex flex-col sm:flex-row justify-between gap-2 text-xs text-muted">
        <p>ZenFlow Enterprise Admin</p>
        <p>Governed by immutable audit logging and strict role isolation.</p>
      </footer>
    </div>
  )
}

export function Panel({
  title,
  description,
  icon: Icon,
  action,
  actions,
  children,
  className = '',
}) {
  const rightSlot = actions || action
  return (
    <section
      className={`rounded-[22px] border border-border bg-surface p-5 sm:p-6 shadow-sm dark:shadow-none space-y-4 ${className}`}
    >
      {(title || description || rightSlot) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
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
              {description && <p className="mt-1 text-xs sm:text-sm text-muted">{description}</p>}
            </div>
          </div>
          {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

const TONE_CLASSES = {
  sage: 'bg-primary-tint text-primary',
  amber: 'bg-amber-tint text-amber',
  teal: 'bg-teal-tint text-teal',
  rose: 'bg-rose-tint text-rose',
}

export function Metric({ label, value, hint, detail, trend, icon: Icon, tone = 'sage', to, tooltip }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.sage
  const subtitle = detail || hint
  const card = (
    <div
      title={tooltip}
      className={`h-full rounded-[20px] border border-border bg-surface p-5 shadow-sm dark:shadow-none transition-all ${
        to ? 'hover:border-primary/50 hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneClass}`}>
          {Icon && <Icon size={19} />}
        </div>
        {trend && (
          <span className="rounded-full bg-primary-tint px-2.5 py-1 text-[11px] font-semibold text-primary">
            {trend}
          </span>
        )}
      </div>
      <p className="mt-4 font-heading text-2xl font-semibold text-text">{value ?? '—'}</p>
      <p className="mt-1 text-xs font-medium text-muted">{label}</p>
      {subtitle && <p className="mt-1.5 text-[11px] text-text-subtle">{subtitle}</p>}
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

export function ActionButton(props) {
  return <Button {...props} />
}

const STATUS_MAP = {
  ACTIVE: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  APPROVED: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  ISSUED: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  READY: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  SUCCEEDED: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  PROCESSED: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  HEALTHY: { cls: 'bg-primary-tint text-primary border-primary/25', icon: CheckCircle2 },
  PENDING: { cls: 'bg-amber-tint text-amber border-amber/25', icon: Clock },
  RENDERING: { cls: 'bg-amber-tint text-amber border-amber/25', icon: Clock },
  WARNING: { cls: 'bg-amber-tint text-amber border-amber/25', icon: AlertTriangle },
  PARTIALLY_REFUNDED: { cls: 'bg-amber-tint text-amber border-amber/25', icon: AlertTriangle },
  SUSPENDED: { cls: 'bg-amber-tint text-amber border-amber/25', icon: PauseCircle },
  FAILED: { cls: 'bg-rose-tint text-rose border-rose/25', icon: XCircle },
  REVOKED: { cls: 'bg-rose-tint text-rose border-rose/25', icon: XCircle },
  REJECTED: { cls: 'bg-rose-tint text-rose border-rose/25', icon: XCircle },
  CRITICAL: { cls: 'bg-rose-tint text-rose border-rose/25', icon: AlertTriangle },
  DELETED: { cls: 'bg-rose-tint text-rose border-rose/25', icon: XCircle },
  REFUNDED: { cls: 'bg-elevated text-muted border-border', icon: CheckCircle2 },
  INACTIVE: { cls: 'bg-elevated text-muted border-border', icon: XCircle },
  ARCHIVED: { cls: 'bg-elevated text-muted border-border', icon: XCircle },
}

export function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase()
  const cfg = STATUS_MAP[key] || { cls: 'bg-elevated text-muted border-border', icon: null }
  const Icon = cfg.icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cfg.cls}`}
    >
      {Icon && <Icon size={12} />}
      {label || status || '—'}
    </span>
  )
}

export function Status({ children }) {
  return <StatusBadge status={children} />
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

export function Notice({ error, type, children, onClose }) {
  const text = error || children
  if (!text) return null
  const tone = type || (error ? 'error' : 'success')
  const toneClass =
    tone === 'error'
      ? 'border-rose/25 bg-rose-tint text-rose'
      : tone === 'pending' || tone === 'warning'
        ? 'border-amber/25 bg-amber-tint text-amber'
        : 'border-primary/25 bg-primary-tint text-primary'

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-[14px] border p-3.5 text-xs sm:text-sm ${toneClass}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {tone === 'error' ? (
          <AlertCircle size={17} className="shrink-0" />
        ) : tone === 'pending' || tone === 'warning' ? (
          <AlertTriangle size={17} className="shrink-0" />
        ) : (
          <CheckCircle2 size={17} className="shrink-0" />
        )}
        <span className="truncate sm:whitespace-normal">{text}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold uppercase tracking-wide hover:underline shrink-0 cursor-pointer"
        >
          Dismiss
        </button>
      )}
    </div>
  )
}

export function Empty({ children = 'No records found.' }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center text-muted">
      <div className="w-11 h-11 rounded-2xl bg-elevated flex items-center justify-center mb-2.5">
        <Inbox size={20} />
      </div>
      <p className="text-sm">{children}</p>
    </div>
  )
}

export function LoadState({
  loading,
  error,
  empty,
  emptyText = 'No records found.',
  onRetry,
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-muted gap-2.5">
        <LoaderCircle className="animate-spin text-primary" size={19} />
        <span>Loading console data…</span>
      </div>
    )
  }
  if (error) {
    return (
      <div className="py-8 text-center space-y-3">
        <AlertCircle className="mx-auto text-rose" size={24} />
        <p className="text-sm text-rose">{error}</p>
        {onRetry && (
          <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={14} /> Retry
          </Button>
        )}
      </div>
    )
  }
  if (empty) {
    return <Empty>{emptyText}</Empty>
  }
  return null
}

export function Table({ columns, rows, empty = 'No records found.' }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead>
          <tr className="border-b border-border-hairline text-[11px] uppercase tracking-wider text-text-subtle">
            {columns.map((c) => (
              <th key={c.key} className="py-3 px-4 font-semibold">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-hairline">
          {rows.map((r, i) => (
            <tr key={r.id || r._id || i} className="hover:bg-elevated/60 transition-colors">
              {columns.map((c) => (
                <td key={c.key} className="py-3.5 px-4 text-text align-middle">
                  {c.render ? c.render(r) : String(r[c.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Field({ label, icon: Icon, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && <Icon size={13} className="text-primary" />}
        {label}
      </span>
      <input
        {...props}
        className={`w-full rounded-[14px] border border-border-subtle bg-canvas/60 px-3.5 py-2.5 text-sm text-text placeholder:text-text-subtle outline-none transition-colors focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15 ${className}`}
      />
    </label>
  )
}

export function SelectField({ label, icon: Icon, children, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && <Icon size={13} className="text-primary" />}
        {label}
      </span>
      <select
        {...props}
        className={`w-full rounded-[14px] border border-border-subtle bg-canvas/60 px-3.5 py-2.5 text-sm text-text outline-none transition-colors focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15 ${className}`}
      >
        {children}
      </select>
    </label>
  )
}

export function TextAreaField({ label, icon: Icon, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && <Icon size={13} className="text-primary" />}
        {label}
      </span>
      <textarea
        {...props}
        className={`w-full rounded-[14px] border border-border-subtle bg-canvas/60 p-3.5 text-sm text-text placeholder:text-text-subtle outline-none transition-colors focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15 ${className}`}
      />
    </label>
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
