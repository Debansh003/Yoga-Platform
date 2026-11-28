
import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { supabase } from '../services/supabase'

import { AdminSidebar } from '../pages/admin/components/AdminSidebar'
import { AdminHeader } from '../pages/admin/components/AdminHeader'

import { QueryProvider } from '../components/providers/QueryProvider'
import { ToastProvider } from '../components/dashboard/shared/Toast'
import { api } from '../lib/api'

export default function AdminLayout() {
  const [status, setStatus] = useState('loading')
  const [adminData, setAdminData] = useState(null)

  useEffect(() => {
    let active = true

    async function verifyAdmin() {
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
          result = await api.get('/api/admin/me')
        } catch (error) {
          if (error.status === 401 || error.status === 403) {
            if (active) setStatus('unauthorized')
            return
          }
          throw error
        }

        if (!result.admin) {
          throw new Error('Administrator information was not returned.')
        }

        if (active) {
          setAdminData(result.admin)
          setStatus('ready')
        }
      } catch (error) {
        console.error('Admin verification failed:', error)

        if (active) setStatus('error')
      }
    }

    verifyAdmin()

    return () => {
      active = false
    }
  }, [])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F7F2]">
        <p className="text-sm text-gray-500">Verifying administrator access...</p>
      </div>
    )
  }

  if (status === 'unauthenticated' || status === 'unauthorized') {
    return <Navigate to="/admin/login" replace />
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#F8F7F2]">
        <p className="text-sm text-red-600">
          Unable to load the Admin Console.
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
      <div className="min-h-screen bg-[#F8F7F2] flex">
        <AdminSidebar />

        <div className="flex-1 flex flex-col min-w-0">
          <AdminHeader
            adminEmail={adminData.email}
            adminName={adminData.name}
            role={adminData.role}
          />

          <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto space-y-8">
            <Outlet />
          </main>
        </div>
      </div>
    </ToastProvider>
  </QueryProvider>
)
}
