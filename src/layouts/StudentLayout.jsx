
import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { supabase } from '../services/supabase'
import AppShell from '../components/student/AppShell'
import { QueryProvider } from '../components/providers/QueryProvider'
import { I18nProvider } from '../lib/i18n/I18nProvider'
import { ToastProvider } from '../components/dashboard/shared/Toast'
import { api } from '../lib/api'

export default function StudentLayout() {
  const [status, setStatus] = useState('loading')
  const [userData, setUserData] = useState(null)

  useEffect(() => {
    let active = true

    async function loadStudentDashboard() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession()

        if (sessionError) throw sessionError

        if (!session?.access_token) {
          if (active) setStatus('unauthenticated')
          return
        }

        let result
        try {
          result = await api.get('/api/me')
        } catch (error) {
          if (error.status === 401 || error.status === 403) {
            if (active) setStatus('unauthorized')
            return
          }
          throw error
        }

        if (!result.user) {
          throw new Error('Student profile information was not returned.')
        }

        if (result.user.role === 'INSTRUCTOR') {
          if (active) setStatus('instructor')
          return
        }
        if (result.user.role === 'ADMIN') {
          if (active) setStatus('admin')
          return
        }
        if (result.user.role !== 'STUDENT') {
          if (active) setStatus('unauthorized')
          return
        }
        const applicationStatus = result.instructorApplication?.approvalStatus
        if (applicationStatus === 'PENDING') {
          if (active) setStatus('pending')
          return
        }
        if (applicationStatus === 'REJECTED') {
          if (active) setStatus('rejected')
          return
        }
        if (applicationStatus === 'SUSPENDED') {
          if (active) setStatus('suspended')
          return
        }

        if (active) {
          setUserData(result.user)
          setStatus('ready')
        }
      } catch (error) {
        console.error('Student dashboard loading failed:', error)

        if (active) {
          setStatus('error')
        }
      }
    }

    loadStudentDashboard()

    return () => {
      active = false
    }
  }, [])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)]">
        <p className="text-sm text-[var(--text-muted)]">Loading your dashboard...</p>
      </div>
    )
  }

  if (status === 'unauthenticated' || status === 'unauthorized') {
    return <Navigate to="/login?next=/dashboard" replace />
  }
  if (status === 'instructor') return <Navigate to="/instructor" replace />
  if (status === 'admin') return <Navigate to="/admin" replace />
  if (status === 'pending') return <Navigate to="/instructor/review" replace />
  if (status === 'rejected') return <Navigate to="/instructor/rejected" replace />
  if (status === 'suspended') return <Navigate to="/instructor/suspended" replace />

  if (status === 'error') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] p-6">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Unable to load your dashboard
        </h2>

        <p className="text-sm text-[var(--text-muted)] text-center">
          Please check your connection and try again.
        </p>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-[var(--primary-sage)] text-white text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <QueryProvider>
      <I18nProvider
        initialLocale={userData.locale || 'en'}
        initialTimezone={userData.timezone || 'Asia/Kolkata'}
      >
        <ToastProvider>
          <AppShell user={userData}>
            <Outlet />
          </AppShell>
        </ToastProvider>
      </I18nProvider>
    </QueryProvider>
  )
}
