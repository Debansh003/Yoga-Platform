
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Sparkles,
} from 'lucide-react'
import { supabase } from '../../services/supabase'
import { api } from '../../lib/api'

export default function AdminLogin() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  async function verifyAdmin() {
    let result
    try {
      result = await api.get('/api/admin/me')
    } catch (error) {
      throw new Error(error.message || 'This account does not have administrator access.', { cause: error })
    }

    if (result.admin?.role !== 'ADMIN') {
      throw new Error('This account does not have administrator access.')
    }

    return result.admin
  }

  async function handleAdminLogin(event) {
    event.preventDefault()

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both email and password.')
      return
    }

    setIsLoading(true)
    setErrorMessage('')
    setStatusMessage('')

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) throw error

      if (!data.session?.access_token) {
        throw new Error('Authentication failed. Please try again.')
      }

      setStatusMessage('Verifying administrator permissions...')

      await verifyAdmin(data.session.access_token)

      setStatusMessage('Authorization confirmed. Redirecting...')

      navigate('/admin', { replace: true })
    } catch (error) {
      console.error('Admin login failed:', error)

      await supabase.auth.signOut()

      setErrorMessage(
        error.message || 'An unexpected error occurred during login.'
      )
      setStatusMessage('')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleGoogleAdminLogin() {
    setIsLoading(true)
    setErrorMessage('')
    setStatusMessage('')

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        },
      })

      if (error) throw error
    } catch (error) {
      console.error('Google admin login failed:', error)
      setErrorMessage(error.message || 'Failed to initiate Google sign-in.')
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#1A2F26] text-[#F8F7F2] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">

      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-[#6B8F71]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-[#233D32]/40 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-md w-full relative z-10 space-y-6">

        <div className="text-center space-y-3">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-2xl bg-[#6B8F71] text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-7 h-7" />
            </div>

            <div className="text-left">
              <span className="font-serif text-2xl font-bold tracking-tight text-white block">
                ZenFlow
              </span>

              <span className="text-[10px] tracking-widest uppercase text-[#A8C2AC] font-semibold block">
                Management Console
              </span>
            </div>
          </Link>

          <div className="pt-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-white/10 text-[#A8C2AC] border border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Restricted RBAC Environment
            </span>
          </div>

          <h1 className="text-2xl font-serif font-bold text-white pt-2">
            Staff & Admin Sign In
          </h1>

          <p className="text-xs text-[#F8F7F2]/70 font-light">
            Authorized personnel only. Non-admin accounts will be rejected.
          </p>
        </div>

        <div className="bg-[#233D32] border border-[#6B8F71]/30 p-6 sm:p-8 rounded-3xl shadow-2xl space-y-5">

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl text-xs bg-red-950/80 border border-red-800 text-red-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {statusMessage && (
            <div className="p-3.5 rounded-xl text-xs bg-[#6B8F71]/20 border border-[#6B8F71]/40 text-[#A8C2AC] flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">

            <label className="block text-xs font-semibold text-[#F8F7F2]">
              Admin Email

              <div className="relative mt-2">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8C2AC]" />

                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@example.com"
                  required
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#1A2F26] border border-white/15 text-white placeholder-white/30 focus:outline-none focus:border-[#6B8F71]"
                />
              </div>
            </label>

            <label className="block text-xs font-semibold text-[#F8F7F2]">
              Password

              <div className="relative mt-2">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8C2AC]" />

                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#1A2F26] border border-white/15 text-white placeholder-white/30 focus:outline-none focus:border-[#6B8F71]"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 bg-[#6B8F71] hover:bg-[#57785D] disabled:opacity-60 text-white py-3 rounded-xl font-semibold shadow-md flex items-center justify-center gap-2 transition-colors"
            >
              <span>
                {isLoading ? 'Verifying...' : 'Sign In to Admin Portal'}
              </span>
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-white/15" />
            <span className="px-3 text-[10px] text-white/40 uppercase tracking-widest">
              Or
            </span>
            <div className="flex-1 border-t border-white/15" />
          </div>

          <button
            type="button"
            onClick={handleGoogleAdminLogin}
            disabled={isLoading}
            className="w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-xs text-[#F8F7F2] font-medium transition-colors flex items-center justify-center gap-2.5"
          >
            <span className="font-bold text-base">G</span>
            Continue with Google
          </button>

          <p className="text-center text-xs text-white/50">
            <Link to="/login" className="underline hover:text-white">
              Back to regular sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
