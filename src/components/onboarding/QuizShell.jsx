import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Leaf,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  WifiOff,
} from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'
import { useI18n } from '../../hooks/useI18n'
import ProgressBar from './ProgressBar'

export default function QuizShell({
  stepKey,
  stepNumber,
  totalSteps,
  eyebrow,
  title,
  subtitle,
  children,
  onBack,
  onNext,
  onSkip,
  nextLabel,
  nextDisabled = false,
  isSaving = false,
  isSubmitting = false,
  saveError = null,
  onRetrySave,
  staleConflict = false,
  showProgress = true,
  showBack = true,
  showSkip = true,
  hideBottomActions = false,
}) {
  const { isDark, toggleTheme } = useTheme()
  const { t } = useI18n()
  const headingRef = useRef(null)
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )

  useEffect(() => {
    const goOnline = () => setIsOffline(false)
    const goOffline = () => setIsOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  useEffect(() => {
    headingRef.current?.focus()
  }, [stepKey])

  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-canvas text-text transition-colors duration-200">
      {/* Left sanctuary photo panel (matches AuthPage split layout) */}
      <section className="hidden lg:flex lg:w-[44%] xl:w-1/2 min-h-screen relative flex-col justify-between overflow-hidden bg-elevated p-10 border-r border-border">
        <img
          src="/yoga-login.jpg"
          alt="Peaceful yoga sanctuary"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/35" />

        <div className="relative z-10 flex items-center gap-3 text-white">
          <div className="w-9 h-9 rounded-full border border-white/70 flex items-center justify-center">
            <Leaf size={18} />
          </div>
          <span className="text-xs font-bold tracking-[0.25em] uppercase">
            {t('onboarding.brand')}
          </span>
        </div>

        <div className="relative z-10 max-w-md text-white pb-4">
          <p className="text-xs font-bold tracking-[0.25em] uppercase mb-3 text-white/90">
            {t('onboarding.heroEyebrow')}
          </p>
          <h2 className="font-heading text-4xl xl:text-5xl font-medium leading-tight">
            {t('onboarding.heroTitle')}
          </h2>
          <p className="mt-4 text-sm text-white/85 leading-relaxed">
            {t('onboarding.heroSubtitle')}
          </p>
        </div>
      </section>

      {/* Right interactive panel */}
      <section className="w-full lg:w-[56%] xl:w-1/2 min-h-screen flex flex-col justify-between p-4 sm:p-8 lg:p-12 pb-24 sm:pb-10">
        {/* Top bar */}
        <header className="w-full max-w-[560px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-primary lg:hidden">
            <Leaf size={20} />
            <span className="font-heading text-xs font-bold tracking-[0.2em] uppercase">
              {t('onboarding.brand')}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {isSaving && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted px-2.5 py-1 rounded-full bg-surface border border-border">
                <Loader2 size={12} className="animate-spin" />
                {t('onboarding.saving')}
              </span>
            )}

            {!isSaving && saveError === null && showProgress && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-primary px-2.5 py-1 rounded-full bg-primary-tint/60">
                <Check size={12} />
                {t('onboarding.saved')}
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[14px] border border-border bg-surface text-muted hover:text-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {showSkip && onSkip && (
              <button
                type="button"
                onClick={onSkip}
                disabled={isSubmitting}
                className="min-h-[44px] px-3.5 rounded-[14px] text-xs sm:text-sm font-medium text-muted hover:text-text hover:bg-surface border border-transparent hover:border-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {t('onboarding.skipForNow')}
              </button>
            )}
          </div>
        </header>

        {/* Main form container */}
        <div className="w-full max-w-[560px] mx-auto my-auto py-6 sm:py-8 space-y-6">
          {/* Screen reader live region */}
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {eyebrow ? `${eyebrow}. ` : ''}
            {title}
          </div>

          {showProgress && totalSteps > 0 && (
            <ProgressBar currentStep={stepNumber} totalSteps={totalSteps} />
          )}

          {isOffline && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[14px] border border-amber bg-amber-tint p-3.5 text-xs text-text"
            >
              <WifiOff size={16} className="shrink-0 mt-0.5 text-amber" />
              <span>{t('onboarding.offlineNotice')}</span>
            </div>
          )}

          {staleConflict && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[14px] border border-teal bg-teal-tint p-3.5 text-xs text-text"
            >
              <RefreshCw size={16} className="shrink-0 mt-0.5 text-teal" />
              <span>{t('onboarding.staleNotice')}</span>
            </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-[14px] border border-rose bg-rose-tint p-3.5 text-xs text-text"
            >
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose" />
                <span>{saveError.message || t('onboarding.saveError')}</span>
              </div>
              {onRetrySave && (
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="shrink-0 min-h-[36px] px-3 rounded-lg bg-surface border border-border text-xs font-semibold hover:bg-elevated"
                >
                  {t('onboarding.retrySave')}
                </button>
              )}
            </div>
          )}

          <div className="space-y-2">
            {eyebrow && (
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                {eyebrow}
              </p>
            )}
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="font-heading text-2xl sm:text-3xl font-semibold text-text leading-tight outline-none"
            >
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-muted leading-relaxed">{subtitle}</p>
            )}
          </div>

          <div>{children}</div>

          {/* Desktop action footer */}
          {!hideBottomActions && (
            <div className="hidden sm:flex items-center justify-between gap-3 pt-4">
              {showBack && onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  disabled={isSubmitting}
                  className="min-h-[44px] px-5 py-3 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated text-text text-sm font-medium inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ArrowLeft size={16} />
                  {t('onboarding.back')}
                </button>
              ) : (
                <span />
              )}

              {onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  disabled={nextDisabled || isSubmitting}
                  className="min-h-[44px] px-6 py-3 rounded-[14px] bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                  <span>{nextLabel || t('onboarding.next')}</span>
                  {!isSubmitting && <ArrowRight size={16} />}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Mobile sticky bottom bar */}
        {!hideBottomActions && (
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-border p-3 flex items-center gap-2.5">
            {showBack && onBack && (
              <button
                type="button"
                onClick={onBack}
                disabled={isSubmitting}
                className="min-h-[44px] px-4 py-2.5 rounded-[14px] border border-border-subtle bg-surface text-text text-sm font-medium inline-flex items-center gap-1.5"
              >
                <ArrowLeft size={16} />
                {t('onboarding.back')}
              </button>
            )}

            {onNext && (
              <button
                type="button"
                onClick={onNext}
                disabled={nextDisabled || isSubmitting}
                className="flex-1 min-h-[44px] px-5 py-2.5 rounded-[14px] bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                <span>{nextLabel || t('onboarding.next')}</span>
                {!isSubmitting && <ArrowRight size={16} />}
              </button>
            )}
          </div>
        )}

        <p className="hidden sm:block text-center text-[11px] text-text-subtle pt-2">
          ZenFlow Mindful Sanctuary
        </p>
      </section>
    </main>
  )
}
