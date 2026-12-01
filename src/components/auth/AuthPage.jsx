import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Leaf,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Moon,
  Sun,
} from 'lucide-react'
import { supabase } from '../../services/supabase'
import { api } from '../../lib/api'
import { validateReturnPath } from '../../lib/returnPath'
import { useTheme } from '../../hooks/useTheme'

const REF_STORAGE_KEY = 'zenflow_pending_ref'
const GIFT_STORAGE_KEY = 'zenflow_pending_gift'

async function flushPendingCodesIfAny() {
  try {
    const referralCode = sessionStorage.getItem(REF_STORAGE_KEY) || undefined
    const giftCode = sessionStorage.getItem(GIFT_STORAGE_KEY) || undefined
    if (!referralCode && !giftCode) return
    await api.post('/api/me/onboarding/codes', {
      ...(referralCode ? { referralCode } : {}),
      ...(giftCode ? { giftCode } : {}),
    })
    sessionStorage.removeItem(REF_STORAGE_KEY)
    sessionStorage.removeItem(GIFT_STORAGE_KEY)
  } catch {
    // Non-blocking: user can still proceed
  }
}

function AuthPage({ initialTab = 'signin' }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isDark, toggleTheme } = useTheme()

  const [activeTab, setActiveTab] = useState(initialTab)
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const [name, setName] = useState('')
  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [agreeToTerms, setAgreeToTerms] = useState(true)

  useEffect(() => {
    const ref = searchParams.get('ref')
    const gift = searchParams.get('gift')
    try {
      if (ref && /^[a-zA-Z0-9_-]{3,64}$/.test(ref.trim())) {
        sessionStorage.setItem(REF_STORAGE_KEY, ref.trim())
      }
      if (gift && /^[a-zA-Z0-9_-]{3,64}$/.test(gift.trim())) {
        sessionStorage.setItem(GIFT_STORAGE_KEY, gift.trim())
      }
    } catch {
      // ignore storage failures
    }
  }, [searchParams])

  function changeTab(tab) {
    if (isLoading) return

    setActiveTab(tab)
    setNotice('')
    setShowPassword(false)

    navigate(tab === 'signin' ? '/login' : '/signup', {
      replace: true,
    })
  }

  async function resolvePostAuthDestination() {
    await flushPendingCodesIfAny()
    const [meResult, stateResult] = await Promise.all([
      api.get('/api/me'),
      api.get('/api/me/state'),
    ])

    const role = meResult.user?.role?.toUpperCase()
    if (role === 'ADMIN') return '/admin'
    if (role === 'INSTRUCTOR') return '/instructor'

    const applicationStatus = meResult.instructorApplication?.approvalStatus
    if (applicationStatus === 'PENDING') return '/instructor/review'
    if (applicationStatus === 'REJECTED') return '/instructor/rejected'
    if (applicationStatus === 'SUSPENDED') return '/instructor/suspended'

    if (stateResult.stage && stateResult.stage !== 'READY') {
      return stateResult.redirectTo || '/onboarding'
    }

    const nextParam = searchParams.get('next')
    return validateReturnPath(nextParam, '/dashboard')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')

    if (!email.trim() || !password) {
      setNotice('Please enter your email and password.')
      return
    }

    if (activeTab === 'signup') {
      if (!name.trim()) {
        setNotice('Please enter your full name.')
        return
      }
      if (password.length < 8) {
        setNotice('Password must be at least 8 characters.')
        return
      }
      if (password !== confirmPassword) {
        setNotice('Passwords do not match.')
        return
      }
      if (!agreeToTerms) {
        setNotice('Please agree to the Terms of Service.')
        return
      }
    }

    setIsLoading(true)

    try {
      if (activeTab === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) {
          setNotice(error.message)
          return
        }

        if (!data.user) {
          setNotice('Unable to authenticate. Please try again.')
          return
        }

        const destination = await resolvePostAuthDestination()
        navigate(destination, { replace: true })
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
          },
        })

        if (error) {
          setNotice(error.message)
          return
        }

        if (data.session) {
          const destination = await resolvePostAuthDestination()
          navigate(destination, { replace: true })
        } else {
          navigate(`/verify-email?email=${encodeURIComponent(email.trim())}`, {
            replace: true,
          })
        }
      }
    } catch (error) {
      console.error('Authentication error:', error)
      setNotice(error.message || 'An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleGoogleSignIn() {
    setNotice('')
    setIsLoading(true)

    try {
      const nextParam = validateReturnPath(searchParams.get('next'), '/dashboard')
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextParam)}`,
        },
      })

      if (error) {
        setNotice(error.message)
      }
    } catch (error) {
      console.error('Google authentication error:', error)
      setNotice('Unable to sign in with Google. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-canvas text-text transition-colors duration-200">
      {/* Left image panel */}
      <section className="hidden lg:flex lg:w-1/2 min-h-screen relative flex-col justify-between overflow-hidden bg-elevated p-10 border-r border-border">
        <img
          src="/yoga-login.jpg"
          alt="Peaceful yoga sanctuary"
          className="absolute inset-0 w-full h-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/30" />

        <div className="relative z-10 flex items-center gap-3 text-white">
          <div className="w-9 h-9 rounded-full border border-white/70 flex items-center justify-center">
            <Leaf size={18} />
          </div>
          <span className="text-xs font-bold tracking-[0.25em]">
            YOGA STUDIO
          </span>
        </div>

        <div className="relative z-10 max-w-md text-white pb-4">
          <p className="text-xs font-bold tracking-[0.25em] mb-4">
            A LITTLE SPACE FOR YOU
          </p>

          <h2 className="font-heading text-5xl font-medium leading-tight">
            Come back to the way you feel.
          </h2>

          <p className="mt-5 text-sm text-white/80 tracking-wide">
            Move with intention. Find your balance.
          </p>
        </div>
      </section>

      {/* Right authentication panel */}
      <section className="w-full lg:w-1/2 min-h-screen flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-3">
          <div className="lg:hidden flex items-center gap-2 text-primary">
            <Leaf size={22} />
            <span className="font-heading text-xs font-bold tracking-[0.2em]">
              ZENFLOW STUDIO
            </span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <p className="text-xs sm:text-sm text-muted">
              {activeTab === 'signin'
                ? 'New to the practice?'
                : 'Already have an account?'}{' '}
              <button
                type="button"
                disabled={isLoading}
                onClick={() =>
                  changeTab(activeTab === 'signin' ? 'signup' : 'signin')
                }
                className="font-semibold text-text hover:underline disabled:opacity-50"
              >
                {activeTab === 'signin' ? 'Create an account' : 'Sign in'}
              </button>
            </p>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-[12px] border border-border bg-surface text-muted hover:text-text"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-[420px] mx-auto my-auto py-10">
          <div className="w-12 h-12 rounded-full bg-primary-tint text-primary flex items-center justify-center mb-5">
            <Leaf size={22} />
          </div>

          <p className="text-[11px] font-bold tracking-[0.25em] text-primary mb-2">
            YOUR PRACTICE AWAITS
          </p>

          <h1 className="font-heading text-3xl sm:text-4xl font-semibold mb-2">
            {activeTab === 'signin'
              ? 'Welcome back.'
              : 'Create an account.'}
          </h1>

          <p className="text-sm text-muted mb-8">
            {activeTab === 'signin'
              ? 'Sign in to pick up where your practice left off.'
              : 'Join our mindful community and begin your practice today.'}
          </p>

          <div className="grid grid-cols-2 mb-7">
            {['signin', 'signup'].map((tab) => (
              <button
                key={tab}
                type="button"
                disabled={isLoading}
                onClick={() => changeTab(tab)}
                className={`pb-3 text-sm border-b-2 transition-colors ${
                  activeTab === tab
                    ? 'border-primary text-text font-semibold'
                    : 'border-border-subtle text-muted'
                }`}
              >
                {tab === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          {notice && (
            <div
              role="status"
              className="mb-5 p-3 rounded-[14px] text-xs bg-primary-tint/60 border border-primary/30 text-text"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {activeTab === 'signup' && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  Full name
                </label>

                <div className="flex items-center gap-3 bg-elevated border border-border-subtle rounded-[14px] px-4 py-3 focus-within:ring-2 focus-within:ring-primary">
                  <Leaf size={17} className="text-muted" />

                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-transparent outline-none text-sm text-text placeholder:text-text-subtle"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-2">
                Email address
              </label>

              <div className="flex items-center gap-3 bg-elevated border border-border-subtle rounded-[14px] px-4 py-3 focus-within:ring-2 focus-within:ring-primary">
                <Mail size={17} className="text-muted" />

                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-transparent outline-none text-sm text-text placeholder:text-text-subtle"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Password
              </label>

              <div className="flex items-center gap-3 bg-elevated border border-border-subtle rounded-[14px] px-4 py-3 focus-within:ring-2 focus-within:ring-primary">
                <Lock size={17} className="text-muted" />

                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    activeTab === 'signin'
                      ? 'current-password'
                      : 'new-password'
                  }
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={activeTab === 'signup' ? 8 : undefined}
                  className="w-full bg-transparent outline-none text-sm text-text placeholder:text-text-subtle"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-muted hover:text-text"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {activeTab === 'signup' && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Confirm password
                  </label>

                  <div className="flex items-center gap-3 bg-elevated border border-border-subtle rounded-[14px] px-4 py-3 focus-within:ring-2 focus-within:ring-primary">
                    <Lock size={17} className="text-muted" />

                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="w-full bg-transparent outline-none text-sm text-text placeholder:text-text-subtle"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={agreeToTerms}
                    onChange={(e) => setAgreeToTerms(e.target.checked)}
                    className="mt-0.5 accent-primary"
                  />

                  <span>
                    I agree to the Terms of Service and Privacy Policy.
                  </span>
                </label>
              </>
            )}

            {activeTab === 'signin' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() =>
                    setNotice('Password reset will be connected in a later step.')
                  }
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[48px] py-3.5 px-6 rounded-[14px] bg-primary hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-on-primary font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isLoading
                ? 'Please wait...'
                : activeTab === 'signin'
                  ? 'Sign in'
                  : 'Create account'}

              {!isLoading && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="relative my-7 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>

            <span className="relative bg-canvas px-4 text-xs text-text-subtle">
              or continue with
            </span>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={handleGoogleSignIn}
            className="w-full min-h-[44px] py-3 rounded-[14px] border border-border-subtle bg-surface text-text text-sm font-medium hover:bg-elevated disabled:opacity-60 transition-colors"
          >
            {isLoading ? 'Please wait...' : 'Continue with Google'}
          </button>
        </div>

        <p className="text-center text-[11px] text-text-subtle pt-4">
          Move with intention · ZenFlow Mindful Sanctuary · All rights reserved.
        </p>
      </section>
    </main>
  )
}

export default AuthPage
