
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  ArrowRight,
  Mail,
  AlertCircle,
  Leaf,
  Home,
  Clock,
  Check,
  Pause,
  Play,
} from 'lucide-react'
import { supabase } from '../services/supabase'

function EmailVerified() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [errorMsg, setErrorMsg] = useState(searchParams.get('error') || '')
  const [countdown, setCountdown] = useState(6)
  const [isPaused, setIsPaused] = useState(false)
  const [isVerifying, setIsVerifying] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function checkSession() {
      try {
        const { data, error } = await supabase.auth.getSession()

        if (error) throw error

        if (cancelled) return

        if (data.session?.user?.email) {
          setEmail(data.session.user.email)
        }
      } catch (error) {
        console.error('Session inspection error:', error)

        if (!cancelled && !errorMsg) {
          setErrorMsg(error.message || 'Unable to verify your session.')
        }
      } finally {
        if (!cancelled) {
          setIsVerifying(false)
        }
      }
    }

    checkSession()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (errorMsg || isPaused || isVerifying) return

    if (countdown <= 0) {
      const loginUrl = email
        ? `/login?verified=true&email=${encodeURIComponent(email)}`
        : '/login?verified=true'

      navigate(loginUrl, { replace: true })
      return
    }

    const timer = setTimeout(() => {
      setCountdown((previous) => previous - 1)
    }, 1000)

    return () => clearTimeout(timer)
  }, [countdown, isPaused, errorMsg, isVerifying, email, navigate])

  const flowSteps = [
    { number: 1, title: 'User Signup', status: 'completed' },
    { number: 2, title: 'Verification Sent', status: 'completed' },
    { number: 3, title: 'Token Validated', status: 'completed' },
    { number: 4, title: 'Email Verified', status: 'current' },
    { number: 5, title: 'Login Page', status: 'upcoming' },
  ]

  return (
    <div className="min-h-screen w-full bg-[#FAF6ED] text-[#29352F] flex flex-col justify-between p-4 sm:p-6 lg:p-8">

      {/* Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#E1EDDD] text-[#47664A] flex items-center justify-center">
            <Leaf className="w-5 h-5" />
          </div>

          <div className="flex flex-col">
            <span className="font-outfit text-lg font-bold">
              ZenFlow
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#6C7B72]">
              Yoga Studio & Sanctuary
            </span>
          </div>
        </Link>

        <Link
          to="/"
          className="text-xs font-semibold text-[#6C7B72] flex items-center gap-1.5"
        >
          <Home size={14} />
          <span>Home</span>
        </Link>
      </header>

      {/* Main card */}
      <main className="flex-1 flex items-center justify-center my-6">
        <div className="max-w-xl w-full bg-white border border-[#D1DBCF] rounded-[28px] p-6 sm:p-10 shadow-sm text-center">

          {errorMsg ? (
            /* Error state */
            <div className="space-y-6">
              <div className="mx-auto w-20 h-20 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                <AlertCircle size={40} />
              </div>

              <div className="space-y-2">
                <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.25em] text-rose-700 bg-rose-50 px-3 py-1 rounded-full">
                  Verification Issue
                </span>

                <h1 className="font-outfit text-2xl sm:text-3xl font-semibold">
                  Verification Link Expired
                </h1>

                <p className="text-sm text-[#6C7B72] max-w-md mx-auto">
                  {errorMsg}
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-[#47664A] text-white text-sm font-semibold"
                >
                  Go to Sign In
                  <ArrowRight size={16} />
                </Link>

                <Link
                  to="/signup"
                  className="w-full sm:w-auto inline-flex items-center justify-center py-3 px-6 rounded-xl border border-[#D1DBCF] bg-[#FAF6EE] text-sm font-medium"
                >
                  Create New Account
                </Link>
              </div>
            </div>
          ) : (
            /* Success state */
            <div className="space-y-7">

              <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-[#E1EDDD] animate-ping opacity-35" />

                <div className="relative w-20 h-20 rounded-full bg-[#E1EDDD] text-[#47664A] flex items-center justify-center">
                  <CheckCircle2 size={40} />
                </div>
              </div>

              <div className="space-y-2">
                <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.25em] text-[#47664A] bg-[#E1EDDD]/70 px-3.5 py-1 rounded-full">
                  STEP 4 • VERIFICATION COMPLETE
                </span>

                <h1 className="font-outfit text-2xl sm:text-3xl font-semibold">
                  Email Verified Successfully!
                </h1>

                <p className="text-sm text-[#6C7B72] max-w-md mx-auto">
                  Your email has been authenticated through Supabase.
                  Your ZenFlow account is ready for your mindful practice.
                </p>
              </div>

              {/* Authentication progress */}
              <div className="py-2">
                <div className="border border-[#E4DFD3] bg-[#FAF6EF]/70 rounded-2xl p-4 sm:p-5 text-left">

                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#47664A]">
                      Authentication Flow
                    </span>

                    <span className="text-[11px] text-[#6C7B72]">
                      Step 4 of 5
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                    {flowSteps.map((step) => {
                      const completed = step.status === 'completed'
                      const current = step.status === 'current'

                      return (
                        <div
                          key={step.number}
                          className={`flex flex-col items-center text-center p-2 rounded-xl ${
                            current
                              ? 'bg-white border border-[#47664A]'
                              : completed
                                ? 'bg-[#E1EDDD]/50 border border-[#D1DBCF]'
                                : 'border border-dashed border-[#D1DBCF] opacity-60'
                          }`}
                        >
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold mb-1.5 ${
                              completed || current
                                ? 'bg-[#47664A] text-white'
                                : 'bg-[#D1DBCF] text-[#6C7B72]'
                            }`}
                          >
                            {completed
                              ? <Check size={14} />
                              : step.number}
                          </div>

                          <span className="text-[10px] font-semibold leading-tight">
                            {step.title}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Verified email */}
              {email && (
                <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-full border border-[#D1DBCF] bg-[#FAF6EE] text-xs">
                  <Mail size={14} className="text-[#47664A]" />
                  <span className="font-medium">{email}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-[11px] font-semibold text-[#47664A] uppercase">
                    Verified
                  </span>
                </div>
              )}

              {/* Login action */}
              <div className="space-y-3 pt-1">
                <Link
                  to={
                    email
                      ? `/login?verified=true&email=${encodeURIComponent(email)}`
                      : '/login?verified=true'
                  }
                  className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-[#47664A] hover:bg-[#3D573F] text-white text-sm font-semibold transition-colors"
                >
                  Proceed to Sign In
                  <ArrowRight size={16} />
                </Link>

                {/* Countdown */}
                <div className="flex items-center justify-between text-xs text-[#6C7B72] px-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Clock size={14} />
                    <span>
                      Redirecting to Sign In in{' '}
                      <strong className="text-[#29352F]">
                        {countdown}s
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsPaused(!isPaused)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#47664A]"
                  >
                    {isPaused ? (
                      <>
                        <Play size={12} />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause size={12} />
                        Pause
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Secondary links */}
              <div className="pt-2 border-t border-[#E4DFD3] flex items-center justify-center gap-4 text-xs text-[#6C7B72]">
                <Link to="/" className="hover:text-[#29352F]">
                  Explore Studio
                </Link>

                <span>•</span>

                <Link to="/login" className="hover:text-[#29352F]">
                  Direct Sign In
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full text-center py-4">
        <p className="text-xs text-[#6C7B72]">
          “Each breath is a new beginning. Step onto your mat with clarity.” • ZenFlow
        </p>
      </footer>
    </div>
  )
}

export default EmailVerified
