import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Leaf,
  LogOut,
  Mail,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { api } from '../lib/api'
import { useTheme } from '../hooks/useTheme'
import { useI18n } from '../hooks/useI18n'
import { useUserState } from '../hooks/useUserState'
import { validateReturnPath } from '../lib/returnPath'

export default function VerifyEmail() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isDark, toggleTheme } = useTheme()
  const { t } = useI18n()
  const { invalidateUserState } = useUserState({ enabled: false })

  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [hasSession, setHasSession] = useState(false)
  const [checking, setChecking] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [showChangeEmail, setShowChangeEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [updatingEmail, setUpdatingEmail] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const returnTo = validateReturnPath(searchParams.get('returnTo'), '/onboarding')

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      const session = data?.session
      if (session) {
        setHasSession(true)
        const { data: userRes } = await supabase.auth.getUser()
        const supaUser = userRes?.user || session.user
        if (supaUser?.email) setEmail(supaUser.email)
        if (supaUser?.email_confirmed_at) {
          setIsConfirmed(true)
        }
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function handleCheckStatus() {
    setChecking(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      if (!sessionData?.session) {
        navigate(`/login?next=${encodeURIComponent(returnTo)}`, { replace: true })
        return
      }
      const { data: refreshed } = await supabase.auth.refreshSession()
      const user = refreshed?.user || (await supabase.auth.getUser()).data?.user
      if (user?.email_confirmed_at) {
        setIsConfirmed(true)
        await invalidateUserState()
        const state = await api.get('/api/me/state')
        navigate(state.redirectTo || '/onboarding', { replace: true })
        return
      }
      setStatusMessage(t('verifyEmail.notConfirmedYet'))
    } catch (err) {
      setErrorMessage(err.message || t('verifyEmail.notConfirmedYet'))
    } finally {
      setChecking(false)
    }
  }

  async function handleResend() {
    if (!email || cooldown > 0 || resending) return
    setResending(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      if (hasSession) {
        await api.post('/api/me/verification/resend', {})
      }
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      })
      if (error) throw error
      setCooldown(60)
      setStatusMessage(t('verifyEmail.resendSuccess'))
    } catch (err) {
      setErrorMessage(err.message || 'Unable to resend confirmation email.')
    } finally {
      setResending(false)
    }
  }

  async function handleChangeEmail(event) {
    event.preventDefault()
    if (!newEmail.trim()) return
    setUpdatingEmail(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const { error } = await supabase.auth.updateUser(
        { email: newEmail.trim() },
        { emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding` },
      )
      if (error) throw error
      setEmail(newEmail.trim())
      setNewEmail('')
      setShowChangeEmail(false)
      setCooldown(60)
      setStatusMessage(t('verifyEmail.changeEmailSent'))
    } catch (err) {
      setErrorMessage(err.message || 'Unable to update email address.')
    } finally {
      setUpdatingEmail(false)
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-canvas text-text transition-colors duration-200">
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
          <h2 className="font-heading text-4xl font-medium leading-tight">
            {t('onboarding.heroTitle')}
          </h2>
        </div>
      </section>

      <section className="w-full lg:w-[56%] xl:w-1/2 min-h-screen flex flex-col justify-between p-5 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between max-w-[460px] w-full mx-auto">
          <div className="flex items-center gap-2 text-primary lg:hidden">
            <Leaf size={20} />
            <span className="font-heading text-xs font-bold tracking-[0.2em] uppercase">
              {t('onboarding.brand')}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="ml-auto min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[14px] border border-border bg-surface text-muted hover:text-text"
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <div className="w-full max-w-[460px] mx-auto my-auto py-8 space-y-6">
          <div className="w-12 h-12 rounded-full bg-primary-tint text-primary flex items-center justify-center">
            {isConfirmed ? <CheckCircle2 size={24} /> : <Mail size={22} />}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
              {t('verifyEmail.eyebrow')}
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-text">
              {t('verifyEmail.title')}
            </h1>
            <p className="text-sm text-muted leading-relaxed">
              {t('verifyEmail.subtitle')}
            </p>
          </div>

          <div className="rounded-[20px] border border-border bg-surface p-4 space-y-2 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted">{t('verifyEmail.emailLabel')}</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold ${
                  isConfirmed
                    ? 'bg-primary-tint text-primary'
                    : 'bg-amber-tint text-amber'
                }`}
              >
                {isConfirmed
                  ? t('verifyEmail.statusConfirmed')
                  : t('verifyEmail.statusPending')}
              </span>
            </div>
            <p className="font-heading text-sm sm:text-base font-semibold text-text break-all">
              {email || '—'}
            </p>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="rounded-[14px] border border-primary/30 bg-primary-tint/50 p-3.5 text-xs text-text"
            >
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[14px] border border-rose bg-rose-tint p-3.5 text-xs text-text"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={checking}
              className="w-full min-h-[48px] px-6 py-3 rounded-[14px] bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw size={16} className={checking ? 'animate-spin' : ''} />
              {checking ? t('verifyEmail.checking') : t('verifyEmail.checkStatus')}
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={!email || cooldown > 0 || resending}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated disabled:opacity-60 text-text text-sm font-medium transition-colors"
            >
              {cooldown > 0
                ? t('verifyEmail.resendCooldown', { seconds: cooldown })
                : t('verifyEmail.resend')}
            </button>
          </div>

          {hasSession && (
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => setShowChangeEmail((v) => !v)}
                className="text-xs font-semibold text-primary hover:underline min-h-[36px]"
              >
                {t('verifyEmail.changeEmail')}
              </button>

              {showChangeEmail && (
                <form onSubmit={handleChangeEmail} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={t('verifyEmail.changeEmailPlaceholder')}
                    className="flex-1 min-h-[44px] rounded-[14px] border border-border-subtle bg-surface px-3.5 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    disabled={updatingEmail}
                    className="min-h-[44px] px-4 py-2 rounded-[14px] bg-primary text-on-primary text-xs font-semibold"
                  >
                    {t('verifyEmail.changeEmailSave')}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            {hasSession && (
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline min-h-[44px]"
              >
                {t('verifyEmail.continueQuiz')}
                <ArrowRight size={14} />
              </Link>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 text-muted hover:text-text min-h-[44px]"
            >
              <LogOut size={14} />
              {t('verifyEmail.signOut')}
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] text-text-subtle">ZenFlow Mindful Sanctuary</p>
      </section>
    </main>
  )
}
