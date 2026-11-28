
import { useState } from 'react'
import {
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react'

export function StepUpAuthDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  actionLabel = 'Authorize Sensitive Action',
  requiresReason = true,
  isDestructive = true,
  isLoading = false,
}) {
  const [reason, setReason] = useState('')
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState(null)

  if (!isOpen) return null

  const handleSubmit = (event) => {
    event.preventDefault()

    if (requiresReason && reason.trim().length < 5) {
      setError(
        'Please provide a justification (min 5 characters) for the audit trail.'
      )
      return
    }

    if (!passcode) {
      setError('Please confirm your admin password or MFA code.')
      return
    }

    setError(null)
    onConfirm(reason.trim(), passcode)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="step-up-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in"
    >
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-7 space-y-5">

        {/* Dialog header */}
        <div className="flex items-start justify-between gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close dialog"
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Title and description */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Step-Up Re-Authentication Required
          </span>

          <h3
            id="step-up-dialog-title"
            className="font-serif text-xl font-bold text-gray-900 dark:text-white"
          >
            {title}
          </h3>

          <p className="text-xs text-gray-500 leading-relaxed">
            {description}
          </p>
        </div>

        {/* Confirmation form */}
        <form onSubmit={handleSubmit} className="space-y-4">

          {requiresReason && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Audit Justification / Reason{' '}
                <span className="text-rose-500">*</span>:
              </label>

              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Student requested full refund per ticket #4029..."
                rows={2}
                required
                className="w-full text-xs p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent focus:outline-none focus:ring-1 focus:ring-[#6B8F71] resize-y"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-gray-400" />

              <span>
                Admin Password or MFA Token{' '}
                <span className="text-rose-500">*</span>:
              </span>
            </label>

            <input
              type="password"
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              placeholder="Confirm password"
              autoComplete="current-password"
              required
              className="w-full text-xs p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent focus:outline-none focus:ring-1 focus:ring-[#6B8F71]"
            />
          </div>

          {/* Validation error */}
          {error && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900"
            >
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3">

            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="rounded-xl px-4 py-2 text-xs font-semibold border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isLoading}
              className={`rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-60 ${
                isDestructive
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#233D32] hover:bg-[#6B8F71]'
              }`}
            >
              {isLoading ? 'Authorizing...' : actionLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
