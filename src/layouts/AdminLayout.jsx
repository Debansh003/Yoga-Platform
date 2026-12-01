import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LogOut,
  MoreHorizontal,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { ADMIN_NAV_GROUPS } from '../pages/admin/components/adminNav'
import { AdminSidebar } from '../pages/admin/components/AdminSidebar'
import { AdminHeader } from '../pages/admin/components/AdminHeader'
import { QueryProvider } from '../components/providers/QueryProvider'
import { ToastProvider } from '../components/dashboard/shared/Toast'
import { api } from '../lib/api'

const ALL_ADMIN_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) => group.items)

const MOBILE_TABS = [
  { id: 'overview', label: 'Metrics', href: '/admin', icon: LayoutDashboard, end: true },
  { id: 'users', label: 'Users', href: '/admin/users', icon: Users },
  { id: 'payments', label: 'Payments', href: '/admin/payments', icon: CreditCard },
  { id: 'health', label: 'Health', href: '/admin/health', icon: Activity },
]

function AdminShellContent({ adminData }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const jumpInputRef = useRef(null)

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('zenflow_admin_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const [isJumpOpen, setIsJumpOpen] = useState(false)
  const [jumpQuery, setJumpQuery] = useState('')

  const overviewQuery = useQuery({
    queryKey: ['admin-kpis-overview', '30d'],
    queryFn: () => api.get('/api/admin/metrics/overview?period=30d'),
  })

  const pendingApplicationsCount = overviewQuery.data?.kpis?.pendingApplications ?? 0
  const alerts = overviewQuery.data?.alerts || []

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setJumpQuery('')
        setIsJumpOpen(true)
      } else if (event.key === 'Escape') {
        setIsJumpOpen(false)
        setJumpQuery('')
        setIsMoreOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (isJumpOpen) {
      window.setTimeout(() => jumpInputRef.current?.focus(), 20)
    }
  }, [isJumpOpen])

  const handleToggleCollapse = () => {
    const next = !isCollapsed
    setIsCollapsed(next)
    try {
      localStorage.setItem('zenflow_admin_sidebar_collapsed', String(next))
    } catch {
      // Ignore storage errors
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Admin sign out failed:', error)
      return
    }
    navigate('/admin/login', { replace: true })
  }

  const currentNav =
    ALL_ADMIN_NAV_ITEMS.find((item) =>
      item.end ? pathname === item.href : pathname.startsWith(item.href),
    ) || ALL_ADMIN_NAV_ITEMS[0]

  const filteredJumpItems = ALL_ADMIN_NAV_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(jumpQuery.trim().toLowerCase()),
  )
  const moreDrawerItems = ALL_ADMIN_NAV_ITEMS.filter(
    (item) => !MOBILE_TABS.some((tab) => tab.href === item.href),
  )
  const isMoreActive = moreDrawerItems.some((item) => pathname.startsWith(item.href))

  return (
    <div className="h-screen w-full bg-canvas text-text flex flex-row antialiased overflow-hidden">
      <AdminSidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        pendingApplicationsCount={pendingApplicationsCount}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        <AdminHeader
          adminEmail={adminData.email}
          adminName={adminData.name}
          role={adminData.role}
          currentSectionLabel={currentNav.label}
          alerts={alerts}
          onOpenJump={() => {
            setJumpQuery('')
            setIsJumpOpen(true)
          }}
        />

        <main
          className={`flex-1 py-6 pb-24 md:pb-12 w-full transition-all duration-300 ${
            isCollapsed
              ? 'px-4 sm:px-6 lg:px-8 max-w-none'
              : 'px-4 sm:px-6 lg:px-8 max-w-7xl 2xl:max-w-[1600px] mx-auto'
          }`}
        >
          <Outlet context={{ admin: adminData }} />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Admin mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-border-hairline bg-surface/95 backdrop-blur-md px-2 flex items-center justify-around select-none"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = tab.end ? pathname === tab.href : pathname.startsWith(tab.href)
          return (
            <Link
              key={tab.id}
              to={tab.href}
              className={`flex flex-col items-center justify-center gap-1 min-w-[60px] py-1 rounded-xl text-[11px] font-medium transition-colors ${
                isActive ? 'text-primary font-semibold' : 'text-muted'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setIsMoreOpen(true)}
          className={`relative flex flex-col items-center justify-center gap-1 min-w-[60px] py-1 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
            isMoreActive ? 'text-primary font-semibold' : 'text-muted'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>More</span>
          {pendingApplicationsCount > 0 && (
            <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-amber" />
          )}
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {isMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/45 flex flex-col justify-end"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsMoreOpen(false)
          }}
        >
          <div className="rounded-t-[24px] border-t border-border-subtle bg-surface p-5 max-h-[82vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-text">{adminData.name || 'Admin'}</p>
                <p className="text-xs text-muted font-mono">{adminData.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                aria-label="Close admin menu"
                className="p-2 rounded-xl text-muted hover:bg-elevated"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {moreDrawerItems.map((item) => {
                const Icon = item.icon
                const isActive = pathname.startsWith(item.href)
                const badgeCount =
                  item.badgeKey === 'pendingApplications' && pendingApplicationsCount > 0
                    ? pendingApplicationsCount
                    : null
                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => setIsMoreOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-primary bg-primary-tint text-primary font-semibold'
                        : 'border-border bg-canvas text-text hover:bg-elevated'
                    }`}
                  >
                    <Icon size={16} className="shrink-0" />
                    <span className="truncate flex-1">{item.label}</span>
                    {badgeCount !== null && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber text-white">
                        {badgeCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-border-hairline">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose/30 bg-rose-tint px-3 py-2.5 text-xs font-semibold text-rose"
              >
                <LogOut size={15} />
                Exit Admin Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Jump Palette (Cmd/Ctrl+K) */}
      {isJumpOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-20 px-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsJumpOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick admin navigation"
            className="w-full max-w-lg rounded-[22px] border border-border-subtle bg-surface shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 border-b border-border-hairline px-4 py-3">
              <Search size={18} className="text-text-subtle shrink-0" />
              <input
                ref={jumpInputRef}
                value={jumpQuery}
                onChange={(e) => setJumpQuery(e.target.value)}
                placeholder="Jump to admin section (Users, Plans, Payments, Health…)"
                className="w-full bg-transparent text-sm text-text placeholder:text-text-subtle outline-none"
              />
              <button
                type="button"
                onClick={() => setIsJumpOpen(false)}
                aria-label="Close quick jump"
                className="p-1 rounded-lg text-muted hover:bg-elevated"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {filteredJumpItems.length ? (
                filteredJumpItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        navigate(item.href)
                        setIsJumpOpen(false)
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-text hover:bg-primary-tint/60 hover:text-primary transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-lg bg-elevated flex items-center justify-center text-primary">
                          <Icon size={16} />
                        </span>
                        <span className="font-medium">{item.label}</span>
                      </span>
                      <ChevronRight size={15} className="text-text-subtle" />
                    </button>
                  )
                })
              ) : (
                <p className="py-6 text-center text-xs text-muted">No matching admin views.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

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
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas text-text">
        <div className="w-11 h-11 rounded-2xl bg-primary-tint text-primary flex items-center justify-center">
          <LoaderCircle className="w-5 h-5 animate-spin" />
        </div>
        <p className="text-sm font-medium text-muted">Verifying administrator access…</p>
      </div>
    )
  }

  if (status === 'unauthenticated' || status === 'unauthorized') {
    return <Navigate to="/admin/login" replace />
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-canvas px-4 text-center">
        <div className="max-w-sm rounded-[22px] border border-border bg-surface p-6 shadow-sm space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-rose-tint text-rose flex items-center justify-center mx-auto">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-heading text-lg font-semibold text-text">
              Unable to load Admin Console
            </h1>
            <p className="mt-1 text-sm text-muted">
              Check your connection and retry verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 w-full rounded-[14px] bg-primary hover:bg-primary-hover px-4 py-2.5 text-sm font-semibold text-on-primary transition-colors cursor-pointer"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <QueryProvider>
      <ToastProvider>
        <AdminShellContent adminData={adminData} />
      </ToastProvider>
    </QueryProvider>
  )
}
