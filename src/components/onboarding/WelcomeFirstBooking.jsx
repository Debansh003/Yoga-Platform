import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Leaf,
  Loader2,
  Moon,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { api } from '../../lib/api'
import { useI18n } from '../../hooks/useI18n'
import { useTheme } from '../../hooks/useTheme'
import { USER_STATE_QUERY_KEY, useUserState } from '../../hooks/useUserState'
import { useOnboarding } from '../../hooks/useOnboarding'

export default function WelcomeFirstBooking() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t, formatDate, formatTime } = useI18n()
  const { isDark, toggleTheme } = useTheme()
  const { userState, invalidateUserState } = useUserState()
  const { dismissWelcome } = useOnboarding({ includeLimitations: false, enabled: false })

  const [bookingSessionId, setBookingSessionId] = useState(null)
  const [bookedSessionTitle, setBookedSessionTitle] = useState('')
  const [bookError, setBookError] = useState('')

  const recsQuery = useQuery({
    queryKey: ['recommendations', 'first-booking'],
    queryFn: () => api.get('/api/recommendations?context=first-booking'),
  })

  const bookMutation = useMutation({
    mutationFn: (sessionId) => api.post(`/api/sessions/${encodeURIComponent(sessionId)}/book`, {}),
    onSuccess: async (_data, sessionId) => {
      const matched = recsQuery.data?.items?.find((item) => item.id === sessionId)
      setBookedSessionTitle(matched?.title || '')
      await Promise.all([
        invalidateUserState(),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['me'] }),
      ])
      setTimeout(() => {
        navigate('/dashboard', { replace: true })
      }, 900)
    },
    onError: (err) => {
      setBookError(err.message || 'Unable to book this session right now.')
      setBookingSessionId(null)
    },
  })

  async function handleSkipToDashboard() {
    await dismissWelcome().catch(() => {})
    await queryClient.invalidateQueries({ queryKey: USER_STATE_QUERY_KEY })
    navigate('/dashboard', { replace: true })
  }

  function handleBook(sessionId) {
    setBookError('')
    setBookingSessionId(sessionId)
    bookMutation.mutate(sessionId)
  }

  const canBook = userState?.flags?.canBook !== false
  const hasActivePlan = userState?.flags?.hasActivePlan
  const creditsRemaining = userState?.trial?.creditsRemaining
  const items = recsQuery.data?.items || []

  return (
    <main className="min-h-screen bg-canvas text-text transition-colors duration-200 px-4 py-8 sm:px-8 sm:py-12">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-primary">
            <div className="w-9 h-9 rounded-full bg-primary-tint flex items-center justify-center">
              <Leaf size={18} />
            </div>
            <span className="font-heading text-xs font-bold tracking-[0.2em] uppercase">
              {t('onboarding.brand')}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[14px] border border-border bg-surface text-muted hover:text-text"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              onClick={handleSkipToDashboard}
              className="min-h-[44px] px-4 py-2 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated text-sm font-medium text-text transition-colors"
            >
              {t('welcome.skipToDashboard')}
            </button>
          </div>
        </header>

        {/* Hero block */}
        <section className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 shadow-sm dark:shadow-none space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
              {t('welcome.eyebrow')}
            </p>

            {hasActivePlan && creditsRemaining !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-3.5 py-1.5 text-xs font-semibold text-primary">
                <Sparkles size={14} />
                {t('welcome.creditsBadge', { credits: creditsRemaining })}
              </span>
            )}
          </div>

          <h1 className="font-heading text-2xl sm:text-4xl font-semibold text-text">
            {t('welcome.title')}
          </h1>
          <p className="text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
            {t('welcome.subtitle')}
          </p>

          {!canBook && (
            <div className="rounded-[16px] border border-amber bg-amber-tint p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-medium text-text">
                {t('welcome.verifyRequired')}
              </p>
              <Link
                to="/verify-email"
                className="min-h-[44px] px-4 py-2 rounded-[14px] bg-primary text-on-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                {t('welcome.verifyNow')}
                <ArrowRight size={14} />
              </Link>
            </div>
          )}

          {canBook && !hasActivePlan && (
            <div className="rounded-[16px] border border-border bg-elevated p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-muted">
                <CreditCard size={18} className="shrink-0 mt-0.5 text-primary" />
                <span>{t('welcome.trialBlockedNote')}</span>
              </div>
              <Link
                to="/dashboard/membership"
                className="min-h-[44px] px-4 py-2 rounded-[14px] bg-primary text-on-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                {t('welcome.viewMemberships')}
                <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>

        {bookedSessionTitle && (
          <div
            role="status"
            className="rounded-[18px] border border-primary/40 bg-primary-tint p-4 flex items-center gap-3 text-sm font-semibold text-text"
          >
            <CheckCircle2 size={20} className="text-primary shrink-0" />
            <span>
              {t('welcome.bookedSuccess')} ({bookedSessionTitle})
            </span>
          </div>
        )}

        {bookError && (
          <div
            role="alert"
            className="rounded-[18px] border border-rose bg-rose-tint p-4 text-sm text-text"
          >
            {bookError}
          </div>
        )}

        {/* Recommended classes */}
        {recsQuery.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-52 rounded-[22px] border border-border bg-surface animate-pulse p-6"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <section className="rounded-[22px] border border-border bg-surface p-8 text-center space-y-4">
            <h2 className="font-heading text-xl font-semibold text-text">
              {t('welcome.emptyTitle')}
            </h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              {t('welcome.emptySubtitle')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to="/dashboard/schedule"
                className="min-h-[44px] px-5 py-2.5 rounded-[14px] bg-primary text-on-primary text-sm font-semibold inline-flex items-center gap-2"
              >
                <Calendar size={16} />
                {t('welcome.notifyMe')}
              </Link>
              <button
                type="button"
                onClick={handleSkipToDashboard}
                className="min-h-[44px] px-5 py-2.5 rounded-[14px] border border-border-subtle bg-surface text-sm font-medium text-text"
              >
                {t('welcome.skipToDashboard')}
              </button>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((session) => {
              const isBookingThis = bookMutation.isPending && bookingSessionId === session.id
              return (
                <article
                  key={session.id}
                  className="rounded-[22px] border border-border bg-surface p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-sm dark:shadow-none"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-tint text-primary">
                        {t(`onboarding.styles.${session.style}.label`, session.style)}
                      </span>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-elevated border border-border text-muted">
                        {t('welcome.creditCost')}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-heading text-lg sm:text-xl font-semibold text-text">
                        {session.title}
                      </h2>
                      <p className="text-xs text-muted mt-1 line-clamp-2">
                        {session.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-muted pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar size={14} className="text-primary shrink-0" />
                        {formatDate(session.startsAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} className="text-primary shrink-0" />
                        {formatTime(session.startsAt)} · {session.durationMin}m
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <User size={14} className="text-primary shrink-0" />
                        {session.instructor?.name}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-text">
                        {t('welcome.spotsLeft', { count: session.spotsLeft })}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canBook || !hasActivePlan || bookMutation.isPending}
                    onClick={() => handleBook(session.id)}
                    className="w-full min-h-[44px] px-5 py-2.5 rounded-[14px] bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {isBookingThis ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>{t('welcome.booking')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('welcome.bookTap')}</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </article>
              )
            })}
          </section>
        )}
      </div>
    </main>
  )
}
