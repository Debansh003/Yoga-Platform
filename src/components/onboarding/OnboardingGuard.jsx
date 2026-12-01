import { useEffect, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Leaf } from 'lucide-react'
import { supabase } from '../../services/supabase'
import { useUserState } from '../../hooks/useUserState'
import { validateReturnPath } from '../../lib/returnPath'

export default function OnboardingGuard({ mode = 'dashboard', children }) {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [sessionState, setSessionState] = useState({ checked: false, hasSession: false })

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSessionState({ checked: true, hasSession: Boolean(data?.session?.access_token) })
      }
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setSessionState({ checked: true, hasSession: Boolean(session?.access_token) })
      }
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const { userState, isLoading, isError, refetch } = useUserState({
    enabled: sessionState.checked && sessionState.hasSession,
  })

  if (!sessionState.checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-muted">
        <Leaf className="w-6 h-6 animate-pulse text-primary" />
      </div>
    )
  }

  // Allow post-signup email confirmation screen even if Supabase has not issued a session yet
  if (!sessionState.hasSession) {
    if (mode === 'verify-email') {
      return children
    }
    const nextPath = validateReturnPath(`${location.pathname}${location.search}`, '/dashboard')
    return <Navigate to={`/login?next=${encodeURIComponent(nextPath)}`} replace />
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-muted">
        <Leaf className="w-6 h-6 animate-pulse text-primary" />
      </div>
    )
  }

  if (isError || !userState) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
        <p className="text-sm text-muted">Unable to check your onboarding state.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="min-h-[44px] px-5 py-2.5 rounded-[14px] bg-primary text-on-primary text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  const role = userState.user?.role
  if (role === 'ADMIN') return <Navigate to="/admin" replace />
  if (role === 'INSTRUCTOR') return <Navigate to="/instructor" replace />

  const returnTo = validateReturnPath(searchParams.get('returnTo'), '/dashboard')
  const retakeRequested = searchParams.get('retake') === '1'
  const currentPath = validateReturnPath(`${location.pathname}${location.search}`, '/dashboard')

  if (userState.stage === 'UNVERIFIED') {
    if (mode === 'verify-email' || mode === 'onboarding') {
      return children
    }
    return (
      <Navigate
        to={`/verify-email?returnTo=${encodeURIComponent(currentPath)}`}
        replace
      />
    )
  }

  if (userState.stage === 'ONBOARDING') {
    if (mode === 'onboarding') {
      return children
    }
    return (
      <Navigate
        to={`/onboarding?returnTo=${encodeURIComponent(currentPath)}`}
        replace
      />
    )
  }

  if (userState.stage === 'WELCOME_BOOKING') {
    if (mode === 'welcome') {
      return children
    }
    if (mode === 'onboarding' && retakeRequested) {
      return children
    }
    if (
      mode === 'dashboard' &&
      (location.pathname.startsWith('/dashboard/membership') ||
        location.pathname.startsWith('/dashboard/settings'))
    ) {
      return children
    }
    return <Navigate to="/welcome" replace />
  }

  // Stage is READY
  if (mode === 'verify-email' || mode === 'welcome') {
    return <Navigate to={returnTo} replace />
  }
  if (mode === 'onboarding' && !retakeRequested) {
    return <Navigate to={returnTo} replace />
  }

  return children
}
