
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Leaf,
  CalendarDays,
  Clock,
  Activity,
  Award,
  Flame,
  ArrowRight,
  Play,
  BookOpen,
  CreditCard,
  UserRound,
  Percent,
  LogOut,
  Sparkles,
  Menu,
  X,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { api } from '../lib/api'
import { loadIndependentRequests } from '../lib/loadIndependentRequests'

const OVERVIEW_REQUESTS = [
  { key: 'profile', path: '/api/me', isValid: (body) => Boolean(body?.user) },
  { key: 'stats', path: '/api/me/stats', isValid: (body) => body && typeof body.totalClasses === 'number' },
  { key: 'bookings', path: '/api/me/bookings?status=upcoming&limit=5', isValid: (body) => Array.isArray(body?.bookings) },
  { key: 'subscription', path: '/api/me/subscription', isValid: (body) => body && Object.hasOwn(body, 'subscription') },
  { key: 'milestones', path: '/api/me/milestones', isValid: (body) => body && Object.hasOwn(body, 'nextMilestone') },
  { key: 'badges', path: '/api/me/badges', isValid: (body) => Array.isArray(body?.earned) },
  { key: 'notifications', path: '/api/notifications', isValid: (body) => Array.isArray(body?.notifications) },
  { key: 'heatmap', path: '/api/me/attendance/heatmap?weeks=4', isValid: (body) => body?.days && typeof body.days === 'object' && !Array.isArray(body.days) },
]

function localDateKey(date, timeZone) {
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  }
  const parts = formatter.formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function addCalendarDays(dateKey, amount) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10)
}

function formatDateTime(value, timeZone) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  try {
    return date.toLocaleString('en-IN', { timeZone, dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
  }
}

function Dashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [overviewLoading, setOverviewLoading] = useState(() => Object.fromEntries(OVERVIEW_REQUESTS.map(({ key }) => [key, true])))
  const [overview, setOverview] = useState({
    profile: null,
    stats: null,
    bookings: null,
    subscription: null,
    milestones: null,
    badges: null,
    notifications: null,
    heatmap: null,
  })
  const [overviewErrors, setOverviewErrors] = useState({})
  const [signingOut, setSigningOut] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const refreshInFlight = useRef(false)
  const refreshPending = useRef(false)
  const overviewMounted = useRef(false)

  useEffect(() => {
    async function loadUser() {
      try {
        const { data, error } = await supabase.auth.getUser()

        if (error || !data.user) {
          navigate('/login', { replace: true })
          return
        }

        setUser(data.user)
      } catch (error) {
        console.error('Dashboard user error:', error)
        navigate('/login', { replace: true })
      } finally {
        setLoading(false)
      }
    }

    loadUser()
  }, [navigate])

  const refreshOverview = useCallback(async () => {
    if (refreshInFlight.current) {
      refreshPending.current = true
      return
    }

    refreshInFlight.current = true
    let repeat
    do {
      refreshPending.current = false
      await loadIndependentRequests(OVERVIEW_REQUESTS.map((request) => async () => {
        try {
          const body = await api.get(request.path)
          if (!request.isValid(body)) throw new Error('The server returned an unexpected response.')
          if (!overviewMounted.current) return
          setOverview((current) => ({ ...current, [request.key]: body }))
          setOverviewErrors((current) => {
            const next = { ...current }
            delete next[request.key]
            return next
          })
        } catch (error) {
          if (overviewMounted.current) {
            setOverviewErrors((current) => ({ ...current, [request.key]: error?.message || 'Unable to load this section.' }))
          }
        } finally {
          if (overviewMounted.current) {
            setOverviewLoading((current) => ({ ...current, [request.key]: false }))
          }
        }
      }))
      repeat = refreshPending.current
    } while (repeat)
    refreshInFlight.current = false
  }, [])

  useEffect(() => {
    let active = true
    let timer
    let lifecycleRefreshAt = 0
    overviewMounted.current = true

    const refreshWhenVisible = () => {
      const now = Date.now()
      if (active && document.visibilityState === 'visible' && now - lifecycleRefreshAt > 1000) {
        lifecycleRefreshAt = now
        refreshOverview()
      }
    }
    const scheduleNext = () => {
      timer = window.setTimeout(async () => {
        if (!active) return
        await refreshOverview()
        scheduleNext()
      }, 60_000)
    }

    refreshOverview()
    scheduleNext()
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      overviewMounted.current = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [refreshOverview])

  async function handleSignOut() {
    setSigningOut(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Sign out error:', error)
      setSigningOut(false)
      return
    }

    navigate('/login', { replace: true })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center">
        <div className="text-center">
          <Leaf className="w-9 h-9 text-[#47664A] mx-auto animate-pulse" />
          <p className="mt-3 text-sm text-[#718075]">
            Preparing your dashboard...
          </p>
        </div>
      </div>
    )
  }

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'Student'

  const navigation = [
    { label: 'Overview', icon: Activity, path: '/dashboard' },
    { label: 'My Bookings', icon: CalendarDays, path: '/dashboard/bookings' },
    { label: 'Schedule', icon: Clock, path: '/dashboard/schedule' },
    { label: 'My Membership', icon: CreditCard, path: '/dashboard/membership' },
    { label: 'My Practice', icon: BookOpen, path: '/dashboard/attendance' },
    { label: 'Certificates', icon: Award, path: '/dashboard/certificates' },
    { label: 'Profile', icon: UserRound, path: '/dashboard/settings' },
  ]

  const stats = [
    { label: 'Classes Attended', key: 'stats', value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : overview.stats?.totalClasses ?? '—', icon: Activity },
    { label: 'Practice Hours', key: 'stats', value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : overview.stats?.totalHours ?? '—', icon: Clock },
    { label: 'Current Streak', key: 'stats', value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : `${overview.stats?.currentStreak ?? '—'} days`, icon: Flame },
    { label: 'Attendance Rate', key: 'stats', value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : overview.stats?.attendanceRate == null ? '—' : `${overview.stats.attendanceRate}%`, icon: Percent },
    { label: 'Achievements', key: 'badges', value: overviewLoading.badges ? '…' : overviewErrors.badges ? '—' : overview.badges?.earned?.length ?? '—', icon: Award },
  ]

  const accountTimeZone = overview.profile?.user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
  const todayKey = localDateKey(new Date(), accountTimeZone)
  const practiceDays = overview.heatmap?.days || {}
  const upcomingBooking = overview.bookings?.bookings?.[0] || null
  const activeSubscription = overview.subscription?.subscription || null
  const nextMilestone = overview.milestones?.nextMilestone || null
  const recentNotifications = overview.notifications?.notifications?.slice(0, 4) || []

  return (
    <div className="min-h-screen bg-[#F5F6F0] text-[#29352F] flex">

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#E5E9E1] flex flex-col transition-transform duration-300 lg:translate-x-0 lg:static lg:min-h-screen ${
          mobileMenu ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-20 px-6 flex items-center gap-3 border-b border-[#E9ECE6]">
          <div className="w-10 h-10 rounded-full bg-[#E1EDDD] text-[#47664A] flex items-center justify-center">
            <Leaf size={22} />
          </div>

          <div>
            <h1 className="font-outfit text-xl font-bold">ZenFlow</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#829087]">
              Student Portal
            </p>
          </div>

          <button
            onClick={() => setMobileMenu(false)}
            className="ml-auto lg:hidden"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-4 pt-7">
          <p className="px-3 mb-3 text-[10px] font-bold tracking-[0.2em] text-[#9AA59C] uppercase">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon
              const active = item.label === 'Overview'

              return (
                <Link
                  key={item.label}
                  to={item.path}
                  onClick={() => setMobileMenu(false)}
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm transition-colors ${
                    active
                      ? 'bg-[#EAF1E7] text-[#355B3B] font-semibold'
                      : 'text-[#718075] hover:bg-[#F5F7F2] hover:text-[#29352F]'
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-[#E9ECE6]">
          <div className="flex items-center gap-3 px-2 py-3">
            <div className="w-10 h-10 rounded-full bg-[#E1EDDD] text-[#47664A] flex items-center justify-center font-semibold">
              {displayName.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">
                {displayName}
              </p>
              <p className="text-[11px] text-[#829087] truncate">
                Student account
              </p>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-[#718075] hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut size={17} />
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileMenu && (
        <button
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={() => setMobileMenu(false)}
          aria-label="Close navigation"
        />
      )}

      {/* Main content */}
      <main className="flex-1 min-w-0">

        {/* Topbar */}
        <header className="h-20 bg-white border-b border-[#E5E9E1] px-5 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(true)}
              className="lg:hidden text-[#47664A]"
              aria-label="Open navigation"
            >
              <Menu size={23} />
            </button>

            <div>
              <p className="text-xs text-[#89958B]">
                Student Workspace
              </p>
              <h2 className="font-outfit text-lg font-semibold">
                Dashboard Overview
              </h2>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#607B6A] bg-[#EDF3E9] px-4 py-2 rounded-full">
            <Sparkles size={14} />
            Your wellness journey
          </div>
        </header>

        <div className="max-w-7xl mx-auto p-5 sm:p-8 space-y-7">

          {/* Welcome header */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[0.2em] uppercase text-[#66816A] mb-2">
                YOUR PERSONAL SPACE
              </p>

              <h1 className="font-outfit text-3xl sm:text-4xl font-semibold">
                Welcome back, {displayName}.
              </h1>

              <p className="mt-2 text-sm text-[#829087]">
                Every breath is an opportunity to begin again.
              </p>
                {overviewErrors.profile && <p role="alert" className="mt-2 text-xs text-amber-700">Profile settings unavailable: {overviewErrors.profile}</p>}
            </div>

            <Link
              to="/dashboard/schedule"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#47664A] text-white text-sm font-semibold hover:bg-[#3B563E] transition-colors"
            >
              <CalendarDays size={17} />
              Explore Classes
            </Link>
          </section>

          {/* Next class and membership */}
          <section className="grid grid-cols-1 xl:grid-cols-5 gap-5">

            <div className="xl:col-span-3 relative overflow-hidden rounded-2xl bg-[#344C3B] text-white p-6 sm:p-8 min-h-[245px] flex flex-col justify-between">
              <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full bg-white/5 blur-2xl" />

              <div className="relative">
                <p className="text-[11px] font-bold tracking-[0.25em] text-[#C5D9C1]">
                  YOUR NEXT CLASS
                </p>

                <h3 className="font-outfit text-2xl sm:text-3xl font-semibold mt-4">
                  {overviewLoading.bookings
                    ? 'Loading your bookings…'
                    : overviewErrors.bookings
                      ? 'Upcoming classes unavailable'
                      : upcomingBooking?.classTitle || 'Your practice starts here.'}
                </h3>

                <p className="text-sm text-white/70 mt-2 max-w-md">
                  {overviewLoading.bookings
                    ? 'Checking your upcoming classes.'
                    : overviewErrors.bookings
                      ? overviewErrors.bookings
                      : upcomingBooking
                        ? `${formatDateTime(upcomingBooking.startsAt, accountTimeZone)} · ${upcomingBooking.instructor?.name || 'Instructor unavailable'}`
                        : "You haven't booked a class yet. Explore our sessions and find the right practice for your day."}
                </p>
              </div>

              <Link
                to={upcomingBooking ? '/dashboard/bookings' : '/dashboard/schedule'}
                className="relative inline-flex items-center gap-2 text-sm font-semibold mt-7"
              >
                {upcomingBooking ? 'View booking' : 'Find a class'}
                <ArrowRight size={17} />
              </Link>
            </div>

            <div className="xl:col-span-2 bg-white rounded-2xl border border-[#E5E9E1] p-6 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center">
                  <p className="text-[11px] font-bold tracking-[0.2em] text-[#66816A]">
                    MEMBERSHIP & CREDITS
                  </p>
                  <CreditCard size={20} className="text-[#66816A]" />
                </div>

                <h3 className="font-outfit text-2xl font-semibold mt-5">
                  {overviewLoading.subscription
                    ? 'Loading membership…'
                    : overviewErrors.subscription
                      ? 'Membership unavailable'
                      : activeSubscription?.plan?.name || 'No active plan'}
                </h3>

                <p className="text-sm text-[#829087] mt-2">
                  {overviewLoading.subscription
                    ? 'Checking your membership status.'
                    : overviewErrors.subscription
                      ? overviewErrors.subscription
                      : activeSubscription
                      ? `${activeSubscription.status}${activeSubscription.creditsRemaining == null ? ' · Unlimited credits' : ` · ${activeSubscription.creditsRemaining} credits remaining`}${activeSubscription.currentPeriodStart ? ` · Started ${formatDateTime(activeSubscription.currentPeriodStart, accountTimeZone)}` : ''}${activeSubscription.currentPeriodEnd ? ` · Ends ${formatDateTime(activeSubscription.currentPeriodEnd, accountTimeZone)}` : ''}`
                        : 'Choose a membership to access available yoga classes.'}
                </p>
              </div>

              <Link
                to="/dashboard/membership"
                className="mt-6 flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#EAF1E7] text-[#355B3B] font-semibold text-sm hover:bg-[#DFEBDD] transition-colors"
              >
                Explore Memberships
                <ArrowRight size={16} />
              </Link>
            </div>
          </section>

          {/* Statistics */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-outfit text-lg font-semibold">
                Your Practice Overview
              </h3>
              <span className="text-xs text-[#89958B]">
                All time
              </span>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
              {stats.map((stat) => {
                const Icon = stat.icon

                return (
                  <div
                    key={stat.label}
                    className="bg-white border border-[#E5E9E1] rounded-2xl p-5"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#EAF1E7] text-[#47664A] flex items-center justify-center">
                      <Icon size={19} />
                    </div>

                    <p className="font-outfit text-2xl font-semibold mt-4">
                      {stat.value}
                    </p>

                    <p className="text-xs text-[#829087] mt-1">
                      {stat.label}
                    </p>
                    {stat.key === 'stats' && overviewErrors.stats && (
                      <p role="alert" className="text-[11px] text-red-700 mt-2">Unavailable: {overviewErrors.stats}</p>
                    )}
                    {stat.key === 'badges' && overviewErrors.badges && (
                      <p role="alert" className="text-[11px] text-red-700 mt-2">Unavailable: {overviewErrors.badges}</p>
                    )}
                    {stat.label === 'Classes Attended' && !overviewLoading.stats && !overviewErrors.stats && overview.stats?.totalClasses === 0 && (
                      <p className="text-[11px] text-[#9AA59C] mt-2">No attendance recorded yet.</p>
                    )}
                    {stat.label === 'Attendance Rate' && !overviewLoading.stats && !overviewErrors.stats && overview.stats?.attendanceRate == null && (
                      <p className="text-[11px] text-[#9AA59C] mt-2">Unavailable until attendance is recorded.</p>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {/* Recent activity */}
          <section className="bg-white border border-[#E5E9E1] rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-outfit text-lg font-semibold">Recent Activity</h3>
              <Activity size={19} className="text-[#66816A]" />
            </div>
            {overviewLoading.notifications ? (
              <p className="mt-5 text-sm text-[#829087]">Loading recent activity…</p>
            ) : overviewErrors.notifications ? (
              <p role="alert" className="mt-5 text-sm text-red-700">Recent activity unavailable: {overviewErrors.notifications}</p>
            ) : recentNotifications.length ? (
              <ul className="mt-4 divide-y divide-[#E5E9E1]">
                {recentNotifications.map((notification) => (
                  <li key={notification.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold">{notification.title}</p>
                    <p className="mt-1 text-xs text-[#829087]">{notification.body}</p>
                    <time className="mt-1 block text-[11px] text-[#9AA59C]" dateTime={notification.createdAt}>
                      {formatDateTime(notification.createdAt, accountTimeZone)}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 text-sm text-[#829087]">No recent activity is available.</p>
            )}
          </section>

          {/* Attendance and certificates */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">

            <div className="bg-white border border-[#E5E9E1] rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <h3 className="font-outfit text-lg font-semibold">
                  Practice Consistency
                </h3>
                <Activity size={19} className="text-[#66816A]" />
              </div>

              <p className="text-sm text-[#829087] mt-2">
                Recorded attended classes during the past four weeks.
              </p>

              {overviewLoading.heatmap ? (
                <p className="mt-6 text-sm text-[#829087]">Loading attendance activity…</p>
              ) : overviewErrors.heatmap ? (
                <p role="alert" className="mt-6 text-sm text-red-700">Attendance activity unavailable: {overviewErrors.heatmap}</p>
              ) : Object.keys(practiceDays).length === 0 ? (
                <p className="mt-6 text-sm text-[#829087]">No practice sessions recorded in this period.</p>
              ) : (
                <div className="mt-6 grid grid-cols-7 gap-2">
                  {Array.from({ length: 28 }).map((_, index) => {
                    const day = addCalendarDays(todayKey, index - 27)
                    const activity = practiceDays[day]
                    const opacity = activity ? Math.min(0.95, 0.2 + activity.count * 0.2) : 0.12
                    return (
                      <div
                        key={day}
                        className="aspect-square rounded-md border border-[#E5E9E1]"
                        style={{ backgroundColor: `rgba(71, 102, 74, ${opacity})` }}
                        title={`${day}: ${activity?.count || 0} classes, ${activity?.minutes || 0} recorded minutes`}
                      />
                    )
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5E9E1] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-outfit text-lg font-semibold">
                    Your Next Milestone
                  </h3>
                  <Award size={20} className="text-[#66816A]" />
                </div>

                {overviewLoading.milestones ? (
                  <p className="mt-7 text-sm text-[#829087]">Loading milestone progress…</p>
                ) : overviewErrors.milestones ? (
                  <p role="alert" className="mt-7 text-sm text-red-700">Milestone progress unavailable: {overviewErrors.milestones}</p>
                ) : nextMilestone ? (
                  <div className="mt-7 flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-[#F5F0DE] text-[#A68A43] flex items-center justify-center"><Award size={27} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm">{nextMilestone.name}</p>
                      <p className="text-xs text-[#829087] mt-1">{nextMilestone.current} of {nextMilestone.target} classes</p>
                      <div className="mt-2 h-2 rounded-full bg-[#EDF0E9]"><div className="h-2 rounded-full bg-[#78947a]" style={{ width: `${Math.min(100, Math.max(0, nextMilestone.progressPercent || 0))}%` }} /></div>
                    </div>
                  </div>
                ) : overview.milestones?.allMilestones?.length ? (
                  <p className="mt-7 text-sm text-[#829087]">All available milestones are complete.</p>
                ) : (
                  <p className="mt-7 text-sm text-[#829087]">No milestone data is available yet.</p>
                )}
              </div>

              <Link
                to="/dashboard/certificates"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#47664A]"
              >
                View Certificates
                <ArrowRight size={16} />
              </Link>
            </div>
          </section>

          {/* Quick actions */}
          <section>
            <h3 className="font-outfit text-lg font-semibold mb-4">
              Quick Actions
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

              {[
                {
                  title: 'Book a Class',
                  description: 'Explore upcoming yoga sessions.',
                  icon: CalendarDays,
                  path: '/dashboard/schedule',
                },
                {
                  title: 'My Bookings',
                  description: 'Manage your upcoming sessions.',
                  icon: BookOpen,
                  path: '/dashboard/bookings',
                },
                {
                  title: 'Watch Classes',
                  description: 'Explore yoga practice recordings.',
                  icon: Play,
                  path: '/dashboard/recordings',
                },
                {
                  title: 'My Membership',
                  description: 'View plans and session credits.',
                  icon: CreditCard,
                  path: '/dashboard/membership',
                },
              ].map((action) => {
                const Icon = action.icon

                return (
                  <Link
                    key={action.title}
                    to={action.path}
                    className="bg-white border border-[#E5E9E1] rounded-2xl p-5 hover:border-[#A7BBA5] hover:-translate-y-0.5 transition-all"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#EAF1E7] text-[#47664A] flex items-center justify-center">
                      <Icon size={19} />
                    </div>

                    <h4 className="font-semibold text-sm mt-4">
                      {action.title}
                    </h4>

                    <p className="text-xs text-[#829087] mt-1">
                      {action.description}
                    </p>
                  </Link>
                )
              })}
            </div>
          </section>

          {/* Footer */}
          <footer className="pt-5 border-t border-[#E1E6DD] flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#89958B]">
            <p>ZenFlow Student Portal</p>
            <p>Move with intention. Find your balance.</p>
          </footer>

        </div>
      </main>
    </div>
  )
}

export default Dashboard
