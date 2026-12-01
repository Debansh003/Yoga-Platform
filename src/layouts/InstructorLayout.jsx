import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ClipboardCheck,
  FolderOpen,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Star,
  Sun,
  UserRound,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { QueryProvider } from '../components/providers/QueryProvider'
import { ToastProvider } from '../components/dashboard/shared/Toast'
import { api } from '../lib/api'
import { useTheme } from '../hooks/useTheme'

const NAV_GROUPS = [
  {
    label: 'Teaching',
    items: [
      { id: 'overview', name: 'Overview', to: '/instructor', icon: LayoutDashboard, end: true },
      { id: 'schedule', name: 'Schedule', to: '/instructor/schedule', icon: CalendarDays },
      { id: 'classes', name: 'My Classes', to: '/instructor/classes', icon: BookOpen },
      { id: 'availability', name: 'Availability', to: '/instructor/availability', icon: CalendarClock },
      { id: 'live', name: 'Live Sessions', to: '/instructor/live', icon: Video },
    ],
  },
  {
    label: 'Students & Care',
    items: [
      { id: 'attendance', name: 'Attendance', to: '/instructor/attendance', icon: ClipboardCheck },
      { id: 'students', name: 'Students', to: '/instructor/students', icon: Users },
      { id: 'reviews', name: 'Reviews', to: '/instructor/reviews', icon: Star },
    ],
  },
  {
    label: 'Studio & Account',
    items: [
      { id: 'earnings', name: 'Earnings', to: '/instructor/earnings', icon: Wallet },
      { id: 'recordings', name: 'Recordings', to: '/instructor/recordings', icon: Clapperboard },
      { id: 'resources', name: 'Resources', to: '/instructor/resources', icon: FolderOpen },
      { id: 'notifications', name: 'Notifications', to: '/instructor/notifications', icon: Bell, hasUnreadBadge: true },
      { id: 'profile', name: 'Profile', to: '/instructor/profile', icon: UserRound },
      { id: 'settings', name: 'Settings', to: '/instructor/settings', icon: Settings },
    ],
  },
]

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items)

const MOBILE_TABS = [
  { id: 'overview', label: 'Overview', to: '/instructor', icon: LayoutDashboard, end: true },
  { id: 'schedule', label: 'Schedule', to: '/instructor/schedule', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance', to: '/instructor/attendance', icon: ClipboardCheck },
  { id: 'live', label: 'Live', to: '/instructor/live', icon: Video },
]

export default function InstructorLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()

  const [status, setStatus] = useState('loading')
  const [instructor, setInstructor] = useState(null)
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0)
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('zenflow_instructor_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const [isJumpOpen, setIsJumpOpen] = useState(false)
  const [jumpQuery, setJumpQuery] = useState('')

  const userMenuRef = useRef(null)
  const jumpInputRef = useRef(null)

  const refreshUnreadNotifications = useCallback(async () => {
    try {
      const data = await api.get('/api/instructor/notifications')
      const count =
        typeof data?.unreadCount === 'number'
          ? data.unreadCount
          : (Array.isArray(data?.notifications) ? data.notifications.filter((n) => !n.read).length : 0)
      setUnreadNotificationsCount(count)
    } catch {
      // Non-blocking badge fetch
    }
  }, [])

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
          try {
            const notifData = await api.get('/api/instructor/notifications')
            if (active) {
              const count =
                typeof notifData?.unreadCount === 'number'
                  ? notifData.unreadCount
                  : (Array.isArray(notifData?.notifications)
                      ? notifData.notifications.filter((n) => !n.read).length
                      : 0)
              setUnreadNotificationsCount(count)
            }
          } catch {
            // Non-blocking badge fetch
          }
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

  useEffect(() => {
    const handleOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setJumpQuery('')
        setIsJumpOpen(true)
      } else if (event.key === 'Escape') {
        setIsJumpOpen(false)
        setJumpQuery('')
        setIsMoreOpen(false)
        setIsUserMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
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
      localStorage.setItem('zenflow_instructor_sidebar_collapsed', String(next))
    } catch {
      // Ignore storage failures
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Sign out failed:', error)
      return
    }
    navigate('/login', { replace: true })
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas text-text">
        <div className="w-11 h-11 rounded-2xl bg-primary-tint text-primary flex items-center justify-center">
          <LoaderCircle className="w-5 h-5 animate-spin" />
        </div>
        <p className="text-sm font-medium text-muted">Verifying instructor studio access…</p>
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
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-canvas px-4 text-center">
        <div className="max-w-sm rounded-[22px] border border-border bg-surface p-6 shadow-sm space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-rose-tint text-rose flex items-center justify-center mx-auto">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-heading text-lg font-semibold text-text">
              Unable to load Instructor Studio
            </h1>
            <p className="mt-1 text-sm text-muted">
              Check your connection and try loading your workspace again.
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

  const firstName = instructor?.name?.split(' ')[0] || 'Instructor'
  const initial = instructor?.name?.[0]?.toUpperCase() || 'I'
  const currentNavItem =
    ALL_NAV_ITEMS.find((item) =>
      item.end ? pathname === item.to : pathname.startsWith(item.to),
    ) || ALL_NAV_ITEMS[0]

  const filteredJumpItems = ALL_NAV_ITEMS.filter((item) =>
    item.name.toLowerCase().includes(jumpQuery.trim().toLowerCase()),
  )
  const moreDrawerItems = ALL_NAV_ITEMS.filter(
    (item) => !MOBILE_TABS.some((tab) => tab.to === item.to),
  )
  const isMoreActive = moreDrawerItems.some((item) => pathname.startsWith(item.to))

  return (
    <QueryProvider>
      <ToastProvider>
        <div className="h-screen w-full bg-canvas text-text flex flex-row antialiased overflow-hidden">
          {/* Desktop / Tablet Collapsible Sidebar */}
          <aside
            className={`hidden md:flex flex-col bg-surface border-r border-border-hairline transition-all duration-300 h-screen sticky top-0 shrink-0 z-30 select-none ${
              isCollapsed ? 'w-20' : 'w-64'
            }`}
          >
            {/* Brand Header */}
            <div
              className={`h-16 flex items-center border-b border-border-hairline shrink-0 ${
                isCollapsed ? 'justify-center relative px-2' : 'justify-between px-4'
              }`}
            >
              <Link
                to="/instructor"
                className="flex items-center gap-3 group min-w-0"
                title={isCollapsed ? 'ZenFlow Instructor Studio' : undefined}
              >
                <div className="w-9 h-9 rounded-full bg-primary-tint text-sage-tint-icon flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  <Leaf className="w-4 h-4 text-sage-tint-icon stroke-[2]" />
                </div>

                {!isCollapsed && (
                  <div className="flex flex-col min-w-0">
                    <span className="font-heading font-bold text-base text-text tracking-tight leading-none truncate">
                      ZenFlow
                    </span>
                    <span className="text-[10px] tracking-[0.18em] font-semibold text-primary uppercase mt-0.5">
                      Instructor Studio
                    </span>
                  </div>
                )}
              </Link>

              {isCollapsed ? (
                <button
                  type="button"
                  onClick={handleToggleCollapse}
                  aria-label="Expand sidebar"
                  className="absolute -right-3 top-5 w-6 h-6 rounded-full border border-border-subtle bg-surface text-muted hover:text-text hover:bg-elevated shadow-xs flex items-center justify-center transition-all cursor-pointer z-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleCollapse}
                  aria-label="Collapse sidebar"
                  className="w-7 h-7 rounded-lg border border-border-subtle bg-elevated text-muted hover:text-text flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Navigation Groups */}
            <nav
              aria-label="Instructor sidebar navigation"
              className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {NAV_GROUPS.map((group) => (
                <div key={group.label} className="space-y-0.5">
                  {!isCollapsed && (
                    <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-text-subtle">
                      {group.label}
                    </p>
                  )}

                  {group.items.map((item) => {
                    const Icon = item.icon
                    const badge =
                      item.hasUnreadBadge && unreadNotificationsCount > 0
                        ? unreadNotificationsCount
                        : undefined

                    return (
                      <NavLink
                        key={item.id}
                        to={item.to}
                        end={Boolean(item.end)}
                        title={isCollapsed ? item.name : undefined}
                        className={({ isActive }) =>
                          `group flex items-center rounded-xl text-sm font-medium transition-all relative ${
                            isCollapsed ? 'justify-center px-0 py-2 w-full' : 'gap-3 px-3 py-1.5'
                          } ${
                            isActive
                              ? 'bg-primary-tint text-primary font-semibold shadow-2xs'
                              : 'text-muted hover:text-text hover:bg-elevated'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                isActive ? 'text-primary' : 'text-muted group-hover:text-text'
                              }`}
                            >
                              <Icon className="w-4 h-4 stroke-[1.9]" />
                            </div>

                            {!isCollapsed && <span className="truncate flex-1">{item.name}</span>}

                            {!isCollapsed && badge !== undefined && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-primary text-on-primary leading-none">
                                {badge}
                              </span>
                            )}

                            {isCollapsed && badge !== undefined && (
                              <span className="absolute top-2 right-4 w-2 h-2 rounded-full bg-rose ring-2 ring-surface" />
                            )}
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </div>
              ))}
            </nav>

            {/* Studio Philosophy Footer */}
            {!isCollapsed && (
              <div className="p-3 border border-border-hairline bg-elevated/60 rounded-xl mx-2.5 mb-2.5 shrink-0">
                <p className="font-heading text-[9px] tracking-[0.25em] font-bold text-primary uppercase mb-0.5">
                  GUIDE WITH PRESENCE
                </p>
                <p className="text-[11px] text-muted leading-snug">
                  Hold mindful space for movement, breath, and community growth.
                </p>
              </div>
            )}
          </aside>

          {/* Main Scrollable Area */}
          <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
            {/* Sticky Glass Topbar */}
            <header className="sticky top-0 z-20 h-16 w-full border-b border-border-hairline bg-surface/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 select-none shrink-0">
              {/* Left: Mobile Brand + Quick Jump Search */}
              <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
                <Link
                  to="/instructor"
                  className="md:hidden w-8 h-8 rounded-full bg-primary-tint text-sage-tint-icon flex items-center justify-center shrink-0"
                  aria-label="ZenFlow Instructor Home"
                >
                  <Leaf className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setJumpQuery('')
                    setIsJumpOpen(true)
                  }}
                  className="flex-1 h-9 px-3.5 rounded-xl border border-border-subtle bg-canvas hover:bg-elevated text-muted flex items-center justify-between text-xs sm:text-sm transition-all shadow-2xs group cursor-pointer min-w-0"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Search className="w-4 h-4 text-text-subtle group-hover:text-text shrink-0" />
                    <span className="truncate">
                      Jump to studio section ({currentNavItem.name})…
                    </span>
                  </span>

                  <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-surface border border-border-subtle rounded-md">
                    ⌘K
                  </kbd>
                </button>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                <Link
                  to="/instructor/schedule"
                  className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-primary-tint text-primary hover:opacity-90 text-xs font-semibold transition-opacity"
                >
                  <Plus size={14} />
                  Schedule Session
                </Link>

                <Link
                  to="/instructor/live"
                  className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-text text-xs font-semibold transition-colors"
                >
                  <Video size={14} className="text-primary" />
                  Live Rooms
                </Link>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="w-9 h-9 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-text flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <Link
                  to="/instructor/notifications"
                  aria-label="View notifications"
                  className="relative w-9 h-9 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-text flex items-center justify-center transition-colors shadow-2xs"
                >
                  <Bell className="w-4 h-4 stroke-[1.8]" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose ring-2 ring-surface animate-pulse" />
                  )}
                </Link>

                {/* Desktop Profile Dropdown */}
                <div className="relative hidden md:block" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsUserMenuOpen((prev) => !prev)}
                    className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-xl border border-border-subtle bg-surface hover:bg-elevated transition-colors shadow-2xs cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-lg bg-primary-tint text-sage-tint-icon font-bold text-xs flex items-center justify-center overflow-hidden">
                      {instructor?.photoUrl ? (
                        <img src={instructor.photoUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        initial
                      )}
                    </div>
                    <span className="hidden lg:inline text-xs font-semibold text-text max-w-[120px] truncate">
                      {firstName}
                    </span>
                    <ChevronDown className="w-3 h-3 text-text-subtle" />
                  </button>

                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-border-subtle bg-surface shadow-xl py-2 z-50">
                      <div className="px-4 py-2.5 border-b border-border-hairline">
                        <p className="text-sm font-semibold text-text truncate">{instructor?.name}</p>
                        <p className="text-xs text-muted truncate">{instructor?.email}</p>
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Approved Instructor
                        </span>
                      </div>
                      <div className="py-1">
                        <Link
                          to="/instructor/profile"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-text hover:bg-elevated transition-colors"
                        >
                          <UserRound size={15} className="text-muted" />
                          Public Profile
                        </Link>
                        <Link
                          to="/instructor/earnings"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-text hover:bg-elevated transition-colors"
                        >
                          <Wallet size={15} className="text-muted" />
                          Earnings &amp; Payouts
                        </Link>
                        <Link
                          to="/instructor/settings"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-text hover:bg-elevated transition-colors"
                        >
                          <Settings size={15} className="text-muted" />
                          Settings
                        </Link>
                      </div>
                      <div className="border-t border-border-hairline pt-1">
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose hover:bg-rose-tint/50 transition-colors cursor-pointer"
                        >
                          <LogOut size={15} />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* Content Viewport */}
            <main
              className={`flex-1 py-6 pb-24 md:pb-12 w-full transition-all duration-300 ${
                isCollapsed
                  ? 'px-4 sm:px-6 lg:px-8 max-w-none'
                  : 'px-4 sm:px-6 lg:px-8 max-w-7xl 2xl:max-w-[1600px] mx-auto'
              }`}
            >
              <Outlet
                context={{
                  instructor,
                  unreadNotificationsCount,
                  refreshUnreadNotifications,
                }}
              />
            </main>
          </div>

          {/* Mobile Bottom Navigation Bar */}
          <nav
            aria-label="Instructor mobile navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-border-hairline bg-surface/95 backdrop-blur-md px-2 flex items-center justify-around select-none"
          >
            {MOBILE_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = tab.end ? pathname === tab.to : pathname.startsWith(tab.to)
              return (
                <Link
                  key={tab.id}
                  to={tab.to}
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
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-rose" />
              )}
            </button>
          </nav>

          {/* Mobile "More" Drawer */}
          {isMoreOpen && (
            <div
              className="md:hidden fixed inset-0 z-50 bg-black/45 flex flex-col justify-end"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setIsMoreOpen(false)
              }}
            >
              <div className="rounded-t-[24px] border-t border-border-subtle bg-surface p-5 max-h-[82vh] overflow-y-auto space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary-tint text-sage-tint-icon font-bold flex items-center justify-center">
                      {initial}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-text">{instructor?.name}</p>
                      <p className="text-xs text-muted">{instructor?.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMoreOpen(false)}
                    aria-label="Close navigation drawer"
                    className="p-2 rounded-xl text-muted hover:bg-elevated"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {moreDrawerItems.map((item) => {
                    const Icon = item.icon
                    const isActive = pathname.startsWith(item.to)
                    return (
                      <Link
                        key={item.id}
                        to={item.to}
                        onClick={() => setIsMoreOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-medium transition-colors ${
                          isActive
                            ? 'border-primary bg-primary-tint text-primary font-semibold'
                            : 'border-border bg-canvas text-text hover:bg-elevated'
                        }`}
                      >
                        <Icon size={16} className="shrink-0" />
                        <span className="truncate flex-1">{item.name}</span>
                        {item.hasUnreadBadge && unreadNotificationsCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-primary text-on-primary">
                            {unreadNotificationsCount}
                          </span>
                        )}
                      </Link>
                    )
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-border-hairline">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-elevated px-3 py-2.5 text-xs font-semibold text-text"
                  >
                    {isDark ? <Sun size={15} /> : <Moon size={15} />}
                    {isDark ? 'Light Mode' : 'Dark Mode'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-rose/30 bg-rose-tint px-3 py-2.5 text-xs font-semibold text-rose"
                  >
                    <LogOut size={15} />
                    Sign Out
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
                aria-label="Quick studio navigation"
                className="w-full max-w-lg rounded-[22px] border border-border-subtle bg-surface shadow-2xl overflow-hidden"
              >
                <div className="flex items-center gap-3 border-b border-border-hairline px-4 py-3">
                  <Search size={18} className="text-text-subtle shrink-0" />
                  <input
                    ref={jumpInputRef}
                    value={jumpQuery}
                    onChange={(e) => setJumpQuery(e.target.value)}
                    placeholder="Go to studio page (Schedule, Attendance, Students, Earnings…)"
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
                            navigate(item.to)
                            setIsJumpOpen(false)
                          }}
                          className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-text hover:bg-primary-tint/60 hover:text-primary transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-elevated flex items-center justify-center text-primary">
                              <Icon size={16} />
                            </span>
                            <span className="font-medium">{item.name}</span>
                          </span>
                          <ChevronRight size={15} className="text-text-subtle" />
                        </button>
                      )
                    })
                  ) : (
                    <p className="py-6 text-center text-xs text-muted">No matching studio sections.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </ToastProvider>
    </QueryProvider>
  )
}
