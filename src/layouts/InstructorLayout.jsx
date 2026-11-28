
import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet } from 'react-router-dom'
import { supabase } from '../services/supabase'

import { QueryProvider } from '../components/providers/QueryProvider'
import { ToastProvider } from '../components/dashboard/shared/Toast'
import { api } from '../lib/api'

export default function InstructorLayout() {
  const [status, setStatus] = useState('loading')
  const [instructor, setInstructor] = useState(null)

  useEffect(() => {
    let active = true

    async function verifyInstructor() {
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
          result = await api.get('/api/instructor/me')
        } catch (error) {
          if (error.status === 401) {
            if (active) setStatus('unauthenticated')
            return
          }
          if (error.status === 403) {
            if (active) {
              if (error.code === 'INSTRUCTOR_PENDING') setStatus('pending')
              else if (error.code === 'INSTRUCTOR_SUSPENDED') setStatus('suspended')
              else if (error.code === 'INSTRUCTOR_REJECTED') setStatus('rejected')
              else setStatus('unauthorized')
            }
            return
          }
          throw error
        }

        if (!result.instructor) {
          throw new Error('Instructor information was not returned.')
        }

        if (active) {
          setInstructor(result.instructor)
          setStatus('ready')
        }
      } catch (error) {
        console.error('Instructor verification failed:', error)

        if (active) setStatus('error')
      }
    }

    verifyInstructor()

    return () => {
      active = false
    }
  }, [])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)]">
        <p className="text-sm text-[var(--text-muted)]">
          Verifying instructor access...
        </p>
      </div>
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login?next=/instructor" replace />
  }

  if (status === 'unauthorized') {
    return <Navigate to="/unauthorized" replace />
  }

  if (status === 'pending') {
    return <Navigate to="/instructor/review" replace />
  }

  if (status === 'rejected') {
    return <Navigate to="/instructor/rejected" replace />
  }

  if (status === 'suspended') {
    return <Navigate to="/instructor/suspended" replace />
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)]">
        <p className="text-sm text-red-600">
          Unable to load the Instructor Portal.
        </p>

        <button
          onClick={() => window.location.reload()}
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
  <QueryProvider>
    <ToastProvider>
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex antialiased">
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[var(--border)] bg-white p-4">
          <p className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Instructor
          </p>
          {[
            ['Overview', '/instructor'],
            ['Schedule', '/instructor/schedule'],
            ['Classes', '/instructor/classes'],
            ['Availability', '/instructor/availability'],
            ['Students', '/instructor/students'],
            ['Attendance', '/instructor/attendance'],
            ['Earnings', '/instructor/earnings'],
            ['Profile', '/instructor/profile'],
            ['Reviews', '/instructor/reviews'],
            ['Live Sessions', '/instructor/live'],
            ['Recordings', '/instructor/recordings'],
            ['Resources', '/instructor/resources'],
            ['Notifications', '/instructor/notifications'],
            ['Settings', '/instructor/settings'],
          ].map(([label, to]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/instructor'}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-[var(--primary-sage)] text-white' : 'text-[var(--text-primary)]'}`
              }
            >
              {label}
            </NavLink>
          ))}
        </aside>

        <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-8">
          <header className="border-b border-[var(--border)] bg-white px-4 py-3 sm:px-6">
            <p className="text-sm font-semibold">{instructor.name}</p>
            <p className="text-xs text-[var(--text-muted)]">{instructor.email}</p>
          </header>
          <nav className="md:hidden flex gap-2 overflow-x-auto border-b border-[var(--border)] bg-white px-3 py-2" aria-label="Instructor navigation">
            {[
              ['Overview', '/instructor'],
              ['Schedule', '/instructor/schedule'],
              ['Classes', '/instructor/classes'],
              ['Availability', '/instructor/availability'],
              ['Students', '/instructor/students'],
              ['Attendance', '/instructor/attendance'],
              ['Earnings', '/instructor/earnings'],
              ['Profile', '/instructor/profile'],
              ['Reviews', '/instructor/reviews'],
              ['Live', '/instructor/live'],
              ['Recordings', '/instructor/recordings'],
              ['Resources', '/instructor/resources'],
              ['Notifications', '/instructor/notifications'],
              ['Settings', '/instructor/settings'],
            ].map(([label, to]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/instructor'}
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-2 text-xs ${isActive ? 'bg-[var(--primary-sage)] text-white' : 'border border-[var(--border)] text-[var(--text-primary)]'}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl 2xl:max-w-[1600px] w-full mx-auto space-y-6">
            <Outlet />
          </main>
        </div>
      </div>
    </ToastProvider>
  </QueryProvider>
)
}
