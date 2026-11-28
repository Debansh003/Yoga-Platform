
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Leaf,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-react'
import { supabase } from '../../services/supabase'
import { api } from '../../lib/api'

function AuthPage({ initialTab = 'signin' }) {
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState(initialTab)
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [agreeToTerms, setAgreeToTerms] = useState(true)

  function changeTab(tab) {
    if (isLoading) return

    setActiveTab(tab)
    setNotice('')
    setShowPassword(false)

    navigate(tab === 'signin' ? '/login' : '/signup', {
      replace: true,
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')

    // Common validation
    if (!email.trim() || !password) {
      setNotice('Please enter your email and password.')
      return
    }

    // Signup validation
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
        // EMAIL AND PASSWORD LOGIN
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

        // ROLE-BASED REDIRECTION
        // ROLE-BASED REDIRECTION — use database role
const result = await api.get('/api/me')

if (!result.user?.role) {
  throw new Error('Unable to retrieve your account role.')
}

const role = result.user.role.toUpperCase()

if (role === 'ADMIN') {
  navigate('/admin', { replace: true })
} else if (role === 'INSTRUCTOR') {
  navigate('/instructor', { replace: true })
} else {
  const applicationStatus = result.instructorApplication?.approvalStatus
  if (applicationStatus === 'PENDING') navigate('/instructor/review', { replace: true })
  else if (applicationStatus === 'REJECTED') navigate('/instructor/rejected', { replace: true })
  else if (applicationStatus === 'SUSPENDED') navigate('/instructor/suspended', { replace: true })
  else navigate('/dashboard', { replace: true })
}
      } else {
        // NEW ACCOUNT REGISTRATION
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/email-verified`,
          },
        })

        if (error) {
          setNotice(error.message)
          return
        }

        if (data.session) {
          navigate('/dashboard', { replace: true })
        } else {
          setNotice(
            'Account created successfully! Please check your email to confirm your account.'
          )
        }
      }
    } catch (error) {
      console.error('Authentication error:', error)
      setNotice('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  // GOOGLE OAUTH LOGIN
  async function handleGoogleSignIn() {
    setNotice('')
    setIsLoading(true)

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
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
    <main className="min-h-screen flex flex-col lg:flex-row bg-[#FAF6ED] text-[#29352F]">

      {/* Left image panel */}
      <section className="hidden lg:flex lg:w-1/2 min-h-screen relative flex-col justify-between overflow-hidden bg-[#2D3F33] p-10">
        <img
          src="/images/yoga-login.jpg"
          alt="Peaceful yoga sanctuary"
          className="absolute inset-0 w-full h-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/30" />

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

          <h2 className="font-outfit text-5xl font-medium leading-tight">
            Come back to the way you feel.
          </h2>

          <p className="mt-5 text-sm text-white/80 tracking-wide">
            Move with intention. Find your balance.
          </p>
        </div>
      </section>

      {/* Right authentication panel */}
      <section className="w-full lg:w-1/2 min-h-screen flex flex-col justify-between p-6 sm:p-10 lg:p-14">

        <div className="flex items-center justify-between">
          <div className="lg:hidden flex items-center gap-2 text-[#47664A]">
            <Leaf size={22} />
            <span className="font-outfit text-xs font-bold tracking-[0.2em]">
              ZENFLOW STUDIO
            </span>
          </div>

          <p className="ml-auto text-xs sm:text-sm text-[#6C7B72]">
            {activeTab === 'signin'
              ? 'New to the practice?'
              : 'Already have an account?'}
            {' '}

            <button
              type="button"
              disabled={isLoading}
              onClick={() =>
                changeTab(activeTab === 'signin' ? 'signup' : 'signin')
              }
              className="font-semibold text-[#29352F] hover:underline disabled:opacity-50"
            >
              {activeTab === 'signin' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>

        <div className="w-full max-w-[420px] mx-auto my-auto py-10">

          <div className="w-12 h-12 rounded-full bg-[#E1EDDD] text-[#35523E] flex items-center justify-center mb-5">
            <Leaf size={22} />
          </div>

          <p className="text-[11px] font-bold tracking-[0.25em] text-[#607B6A] mb-2">
            YOUR PRACTICE AWAITS
          </p>

          <h1 className="font-outfit text-3xl sm:text-4xl font-semibold mb-2">
            {activeTab === 'signin'
              ? 'Welcome back.'
              : 'Create an account.'}
          </h1>

          <p className="text-sm text-[#6C7B72] mb-8">
            {activeTab === 'signin'
              ? 'Sign in to pick up where your practice left off.'
              : 'Join our mindful community and begin your practice today.'}
          </p>

          {/* Authentication tabs */}
          <div className="grid grid-cols-2 mb-7">
            {['signin', 'signup'].map((tab) => (
              <button
                key={tab}
                type="button"
                disabled={isLoading}
                onClick={() => changeTab(tab)}
                className={`pb-3 text-sm border-b-2 transition-colors ${
                  activeTab === tab
                    ? 'border-[#47664A] text-[#29352F] font-semibold'
                    : 'border-[#D1DBCF] text-[#6C7B72]'
                }`}
              >
                {tab === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          {/* Authentication messages */}
          {notice && (
            <div
              role="status"
              className="mb-5 p-3 rounded-xl text-xs bg-[#EDF5EE] border border-[#CDE5D1] text-[#2D5A37]"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Full name */}
            {activeTab === 'signup' && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  Full name
                </label>

                <div className="flex items-center gap-3 bg-[#FAF6EE] border border-[#D1DBCF] rounded-xl px-4 py-3">
                  <Leaf size={17} className="text-[#637063]" />

                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-transparent outline-none text-sm"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-sm font-medium mb-2">
                Email address
              </label>

              <div className="flex items-center gap-3 bg-[#FAF6EE] border border-[#D1DBCF] rounded-xl px-4 py-3">
                <Mail size={17} className="text-[#637063]" />

                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-transparent outline-none text-sm"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium mb-2">
                Password
              </label>

              <div className="flex items-center gap-3 bg-[#FAF6EE] border border-[#D1DBCF] rounded-xl px-4 py-3">
                <Lock size={17} className="text-[#637063]" />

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
                  className="w-full bg-transparent outline-none text-sm"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* Confirm password */}
            {activeTab === 'signup' && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Confirm password
                  </label>

                  <div className="flex items-center gap-3 bg-[#FAF6EE] border border-[#D1DBCF] rounded-xl px-4 py-3">
                    <Lock size={17} className="text-[#637063]" />

                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="w-full bg-transparent outline-none text-sm"
                    />
                  </div>
                </div>

                {/* Terms and conditions */}
                <label className="flex items-start gap-2 text-xs text-[#6C7B72]">
                  <input
                    type="checkbox"
                    checked={agreeToTerms}
                    onChange={(e) => setAgreeToTerms(e.target.checked)}
                    className="mt-0.5 accent-[#47664A]"
                  />

                  <span>
                    I agree to the Terms of Service and Privacy Policy.
                  </span>
                </label>
              </>
            )}

            {/* Forgot password */}
            {activeTab === 'signin' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() =>
                    setNotice('Password reset will be connected in a later step.')
                  }
                  className="text-xs font-medium text-[#47664A] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-6 rounded-xl bg-[#47664A] hover:bg-[#3B563E] disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isLoading
                ? 'Please wait...'
                : activeTab === 'signin'
                  ? 'Sign in'
                  : 'Create account'}

              {!isLoading && <ArrowRight size={17} />}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-7 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E4DFD5]" />
            </div>

            <span className="relative bg-[#FAF6ED] px-4 text-xs text-[#8A978F]">
              or continue with
            </span>
          </div>

          {/* Google authentication */}
          <button
            type="button"
            disabled={isLoading}
            onClick={handleGoogleSignIn}
            className="w-full py-3 rounded-xl border border-[#D1DBCF] bg-[#FAF6EE] text-sm font-medium hover:bg-[#F3EFE5] disabled:opacity-60 transition-colors"
          >
            {isLoading ? 'Please wait...' : 'Continue with Google'}
          </button>
        </div>

        <p className="text-center text-[11px] text-[#8C9B92] pt-4">
          Move with intention · ZenFlow Mindful Sanctuary · All rights reserved.
        </p>
      </section>
    </main>
  )
}

export default AuthPage
