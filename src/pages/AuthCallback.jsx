import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Leaf } from 'lucide-react'
import { supabase } from '../services/supabase'
import { api } from '../lib/api'
import { validateReturnPath } from '../lib/returnPath'

const REF_STORAGE_KEY = 'zenflow_pending_ref'
const GIFT_STORAGE_KEY = 'zenflow_pending_gift'

function AuthCallback() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [message, setMessage] = useState('Verifying your account...')
  const [errorMessage, setErrorMessage] = useState('')
  const hasProcessed = useRef(false)

  useEffect(() => {
    if (hasProcessed.current) return
    hasProcessed.current = true

    async function handleCallback() {
      const hashParams = new URLSearchParams(
        window.location.hash.substring(1),
      )

      const code = searchParams.get('code')
      const tokenHash = searchParams.get('token_hash')
      const type = searchParams.get('type')

      const accessToken = hashParams.get('access_token')
      const refreshToken = hashParams.get('refresh_token')

      const urlError =
        searchParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error')

      try {
        if (urlError) {
          throw new Error(urlError)
        }

        let result

        if (accessToken && refreshToken) {
          result = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
        } else if (code) {
          result = await supabase.auth.exchangeCodeForSession(code)
        } else if (tokenHash && type) {
          result = await supabase.auth.verifyOtp({
            type,
            token_hash: tokenHash,
          })
        } else {
          result = await supabase.auth.getSession()
        }

        if (result.error) {
          throw result.error
        }

        const session = result.data?.session

        // Strip tokens from the URL
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname + window.location.search,
        )

        if (!session) {
          // Cross-device email verification link case: confirmation succeeded via tokenHash/code
          // without a browser session; send user to login with verified banner.
          if (tokenHash || type === 'signup' || type === 'email') {
            navigate('/email-verified', { replace: true })
            return
          }
          throw new Error('No active session was received. Please sign in again.')
        }

        setMessage('Authentication successful. Redirecting...')

        // Flush any stored referral or gift code once verified/authenticated
        try {
          const referralCode = sessionStorage.getItem(REF_STORAGE_KEY) || undefined
          const giftCode = sessionStorage.getItem(GIFT_STORAGE_KEY) || undefined
          if (referralCode || giftCode) {
            await api.post('/api/me/onboarding/codes', {
              ...(referralCode ? { referralCode } : {}),
              ...(giftCode ? { giftCode } : {}),
            })
            sessionStorage.removeItem(REF_STORAGE_KEY)
            sessionStorage.removeItem(GIFT_STORAGE_KEY)
          }
        } catch {
          // Non-blocking
        }

        const [identity, userState] = await Promise.all([
          api.get('/api/me'),
          api.get('/api/me/state'),
        ])

        const role = identity.user?.role
        if (role === 'ADMIN') {
          navigate('/admin', { replace: true })
          return
        }
        if (role === 'INSTRUCTOR') {
          navigate('/instructor', { replace: true })
          return
        }

        const instructorStatus = identity.instructorApplication?.approvalStatus
        if (role === 'STUDENT' && instructorStatus === 'PENDING') {
          navigate('/instructor/review', { replace: true })
          return
        }
        if (role === 'STUDENT' && instructorStatus === 'REJECTED') {
          navigate('/instructor/rejected', { replace: true })
          return
        }
        if (instructorStatus === 'SUSPENDED') {
          navigate('/instructor/suspended', { replace: true })
          return
        }

        if (!session.user?.email_confirmed_at || userState.stage === 'UNVERIFIED') {
          navigate('/verify-email', { replace: true })
          return
        }

        if (userState.stage && userState.stage !== 'READY') {
          navigate(userState.redirectTo || '/onboarding', { replace: true })
          return
        }

        const requestedNext = validateReturnPath(searchParams.get('next'), '/dashboard')
        navigate(requestedNext, { replace: true })
      } catch (error) {
        console.error('Authentication callback error:', error)
        setMessage('Authentication failed.')
        setErrorMessage(error.message || 'Unable to complete authentication.')
      }
    }

    handleCallback()
  }, [navigate, searchParams])

  return (
    <main className="min-h-screen bg-canvas text-text flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center bg-surface rounded-[22px] p-10 shadow-sm dark:shadow-none border border-border">
        <div className="w-16 h-16 mx-auto rounded-full bg-primary-tint text-primary flex items-center justify-center mb-6">
          <Leaf size={30} />
        </div>

        <h1 className="font-heading text-2xl font-semibold text-text mb-3">
          {message}
        </h1>

        {errorMessage ? (
          <>
            <p className="text-sm text-rose mb-6">{errorMessage}</p>

            <button
              onClick={() => navigate('/login', { replace: true })}
              className="min-h-[44px] px-6 py-3 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary text-sm font-medium"
            >
              Return to login
            </button>
          </>
        ) : (
          <p className="text-sm text-muted">
            Please wait while we complete your authentication.
          </p>
        )}
      </div>
    </main>
  )
}

export default AuthCallback
