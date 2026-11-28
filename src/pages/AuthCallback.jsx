
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { Leaf } from 'lucide-react'
import { api } from '../lib/api'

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
        window.location.hash.substring(1)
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

        // 1. Google OAuth implicit flow
        if (accessToken && refreshToken) {
          result = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
        }

        // 2. PKCE authorization code flow
        else if (code) {
          result = await supabase.auth.exchangeCodeForSession(code)
        }

        // 3. Email verification
        else if (tokenHash && type) {
          result = await supabase.auth.verifyOtp({
            type,
            token_hash: tokenHash,
          })
        }

        // 4. Check existing session
        else {
          result = await supabase.auth.getSession()
        }

        if (result.error) {
          throw result.error
        }

        const session = result.data?.session

        if (!session) {
          throw new Error(
            'No active session was received. Please sign in again.'
          )
        }

        setMessage('Authentication successful. Redirecting...')

        // Remove authentication tokens from the visible URL.
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname + window.location.search
        )

        if (!session.user?.email_confirmed_at) {
          throw new Error('Please verify your email address before continuing.')
        }

        const identity = await api.get('/api/me')
        const role = identity.user?.role
        let destination

        if (role === 'ADMIN') destination = '/admin'
        else if (role === 'INSTRUCTOR') destination = '/instructor'
        else destination = '/dashboard'

        const instructorStatus = identity.instructorApplication?.approvalStatus
        if (role === 'STUDENT' && instructorStatus === 'PENDING') {
          destination = '/instructor/review'
        } else if (role === 'STUDENT' && instructorStatus === 'REJECTED') {
          destination = '/instructor/rejected'
        } else if (instructorStatus === 'SUSPENDED') {
          destination = '/instructor/suspended'
        }

        const userEmail = session.user?.email
        const destinationWithEmail = userEmail
          ? `${destination}${destination.includes('?') ? '&' : '?'}email=${encodeURIComponent(userEmail)}`
          : destination

        navigate(destinationWithEmail, { replace: true })

      } catch (error) {
        console.error('Authentication callback error:', error)

        setMessage('Authentication failed.')
        setErrorMessage(
          error.message || 'Unable to complete authentication.'
        )
      }
    }

    handleCallback()
  }, [navigate, searchParams])

  return (
    <main className="min-h-screen bg-[#FAF6ED] flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center bg-white rounded-2xl p-10 shadow-sm border border-[#E4DFD5]">

        <div className="w-16 h-16 mx-auto rounded-full bg-[#E1EDDD] text-[#35523E] flex items-center justify-center mb-6">
          <Leaf size={30} />
        </div>

        <h1 className="font-outfit text-2xl font-semibold text-[#29352F] mb-3">
          {message}
        </h1>

        {errorMessage ? (
          <>
            <p className="text-sm text-red-600 mb-6">
              {errorMessage}
            </p>

            <button
              onClick={() => navigate('/login', { replace: true })}
              className="px-6 py-3 rounded-xl bg-[#47664A] text-white text-sm font-medium"
            >
              Return to login
            </button>
          </>
        ) : (
          <p className="text-sm text-[#6C7B72]">
            Please wait while we complete your authentication.
          </p>
        )}

      </div>
    </main>
  )
}

export default AuthCallback
