import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  Clock,
  Activity,
  Award,
  Flame,
  ArrowRight,
  Play,
  BookOpen,
  CreditCard,
  Percent,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { api } from '../lib/api'
import { loadIndependentRequests } from '../lib/loadIndependentRequests'
import { useUserState } from '../hooks/useUserState'
import GettingStartedChecklist from '../components/onboarding/GettingStartedChecklist'

const OVERVIEW_REQUESTS = [
  { key: 'profile', path: '/api/me', isValid: (body) => Boolean(body?.user) },
  { key: 'stats', path: '/api/me/stats', isValid: (body) => body && typeof body.totalClasses === 'number' },
  { key: 'bookings', path: '/api/me/bookings?status=upcoming&limit=5', isValid: (body) => Array.isArray(body?.bookings) },
  { key: 'subscription', path: '/api/me/subscription', isValid: (body) => body && Object.hasOwn(body, 'subscription') },
  { key: 'milestones', path: '/api/me/milestones', isValid: (body) => body && Object.hasOwn(body, 'nextMilestone') },
  { key: 'certificates', path: '/api/me/certificates', isValid: (body) => Array.isArray(body?.certificates) },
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
  const { userState } = useUserState()
  const [authUser, setAuthUser] = useState(null)
  const [overviewLoading, setOverviewLoading] = useState(() =>
    Object.fromEntries(OVERVIEW_REQUESTS.map(({ key }) => [key, true])),
  )
  const [overview, setOverview] = useState({
    profile: null,
    stats: null,
    bookings: null,
    subscription: null,
    milestones: null,
    certificates: null,
    badges: null,
    notifications: null,
    heatmap: null,
  })
  const [overviewErrors, setOverviewErrors] = useState({})
  const refreshInFlight = useRef(false)
  const refreshPending = useRef(false)
  const overviewMounted = useRef(false)

  useEffect(() => {
    let active = true
    supabase.auth.getUser().then(({ data }) => {
      if (active && data?.user) setAuthUser(data.user)
    })
    return () => {
      active = false
    }
  }, [])

  const refreshOverview = useCallback(async () => {
    if (refreshInFlight.current) {
      refreshPending.current = true
      return
    }

    refreshInFlight.current = true
    let repeat
    do {
      refreshPending.current = false
      await loadIndependentRequests(
        OVERVIEW_REQUESTS.map((request) => async () => {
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
              setOverviewErrors((current) => ({
                ...current,
                [request.key]: error?.message || 'Unable to load this section.',
              }))
            }
          } finally {
            if (overviewMounted.current) {
              setOverviewLoading((current) => ({ ...current, [request.key]: false }))
            }
          }
        }),
      )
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

  const displayName =
    overview.profile?.user?.name ||
    userState?.user?.name ||
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    authUser?.email?.split('@')[0] ||
    'Student'

  const stats = [
    {
      label: 'Classes Attended',
      key: 'stats',
      value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : overview.stats?.totalClasses ?? '—',
      icon: Activity,
    },
    {
      label: 'Practice Hours',
      key: 'stats',
      value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : overview.stats?.totalHours ?? '—',
      icon: Clock,
    },
    {
      label: 'Current Streak',
      key: 'stats',
      value: overviewLoading.stats ? '…' : overviewErrors.stats ? '—' : `${overview.stats?.currentStreak ?? '—'} days`,
      icon: Flame,
    },
    {
      label: 'Attendance Rate',
      key: 'stats',
      value:
        overviewLoading.stats
          ? '…'
          : overviewErrors.stats
            ? '—'
            : overview.stats?.attendanceRate == null
              ? '—'
              : `${overview.stats.attendanceRate}%`,
      icon: Percent,
    },
    {
      label: 'Achievements',
      key: 'badges',
      value:
        overviewLoading.badges && overviewLoading.certificates
          ? '…'
          : overviewErrors.badges && overviewErrors.certificates
            ? '—'
            : (overview.badges?.earned?.length ?? 0) +
              (overview.certificates?.summary?.issued ?? 0),
      icon: Award,
    },
  ]

  const accountTimeZone =
    overview.profile?.user?.timezone ||
    userState?.user?.timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    'Asia/Kolkata'
  const todayKey = localDateKey(new Date(), accountTimeZone)
  const practiceDays = overview.heatmap?.days || {}
  const upcomingBooking = overview.bookings?.bookings?.[0] || null
  const activeSubscription = overview.subscription?.subscription || null
  const nextMilestone = overview.milestones?.nextMilestone || null
  const earnedCertificates = (overview.certificates?.certificates || []).filter(
    (c) => c.status === 'ISSUED',
  )
  const recentNotifications = overview.notifications?.notifications?.slice(0, 4) || []

  return (
    <div className="w-full space-y-6 text-text">
      <GettingStartedChecklist />

      {/* Welcome header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-primary mb-1.5">
            YOUR PERSONAL SPACE
          </p>

          <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-semibold text-text">
            Welcome back, {displayName}.
          </h1>

          <p className="mt-1.5 text-sm text-muted">
            Every breath is an opportunity to begin again.
          </p>
          {overviewErrors.profile && (
            <p role="alert" className="mt-2 text-xs text-amber">
              Profile settings unavailable: {overviewErrors.profile}
            </p>
          )}
        </div>

        <Link
          to="/dashboard/schedule"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold transition-colors shrink-0"
        >
          <CalendarDays size={17} />
          Explore Classes
        </Link>
      </section>

      {/* Next class and membership */}
      <section className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-3 relative overflow-hidden rounded-[22px] bg-[#344C3B] text-white p-6 sm:p-8 min-h-[240px] flex flex-col justify-between">
          <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full bg-white/5 blur-2xl" />

          <div className="relative">
            <p className="text-[11px] font-bold tracking-[0.25em] text-[#C5D9C1]">
              YOUR NEXT CLASS
            </p>

            <h2 className="font-heading text-2xl sm:text-3xl font-semibold mt-4">
              {overviewLoading.bookings
                ? 'Loading your bookings…'
                : overviewErrors.bookings
                  ? 'Upcoming classes unavailable'
                  : upcomingBooking?.classTitle || 'Your practice starts here.'}
            </h2>

            <p className="text-sm text-white/75 mt-2 max-w-md">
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
            className="relative inline-flex items-center gap-2 text-sm font-semibold mt-7 hover:underline"
          >
            {upcomingBooking ? 'View booking' : 'Find a class'}
            <ArrowRight size={17} />
          </Link>
        </div>

        <div className="xl:col-span-2 bg-surface rounded-[22px] border border-border p-6 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div>
            <div className="flex justify-between items-center">
              <p className="text-[11px] font-bold tracking-[0.2em] text-primary">
                MEMBERSHIP &amp; CREDITS
              </p>
              <CreditCard size={20} className="text-primary" />
            </div>

            <h2 className="font-heading text-2xl font-semibold text-text mt-5">
              {overviewLoading.subscription
                ? 'Loading membership…'
                : overviewErrors.subscription
                  ? 'Membership unavailable'
                  : activeSubscription?.plan?.name || 'No active plan'}
            </h2>

            <p className="text-sm text-muted mt-2">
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
            className="mt-6 flex items-center justify-center gap-2 w-full py-3 rounded-[14px] bg-primary-tint text-primary font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            {activeSubscription ? 'Manage Membership' : 'Explore Memberships'}
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Statistics */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold text-text">
            Your Practice Overview
          </h2>
          <span className="text-xs text-muted">All time</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
          {stats.map((stat) => {
            const Icon = stat.icon

            return (
              <div
                key={stat.label}
                className="bg-surface border border-border rounded-[20px] p-5 shadow-sm dark:shadow-none"
              >
                <div className="w-10 h-10 rounded-xl bg-primary-tint text-primary flex items-center justify-center">
                  <Icon size={19} />
                </div>

                <p className="font-heading text-2xl font-semibold text-text mt-4">
                  {stat.value}
                </p>

                <p className="text-xs text-muted mt-1">{stat.label}</p>

                {stat.key === 'stats' && overviewErrors.stats && (
                  <p role="alert" className="text-[11px] text-rose mt-2">
                    Unavailable: {overviewErrors.stats}
                  </p>
                )}
                {stat.key === 'badges' && overviewErrors.badges && (
                  <p role="alert" className="text-[11px] text-rose mt-2">
                    Unavailable: {overviewErrors.badges}
                  </p>
                )}
                {stat.label === 'Classes Attended' &&
                  !overviewLoading.stats &&
                  !overviewErrors.stats &&
                  overview.stats?.totalClasses === 0 && (
                    <p className="text-[11px] text-muted mt-2">No attendance recorded yet.</p>
                  )}
                {stat.label === 'Attendance Rate' &&
                  !overviewLoading.stats &&
                  !overviewErrors.stats &&
                  overview.stats?.attendanceRate == null && (
                    <p className="text-[11px] text-muted mt-2">
                      Unavailable until attendance is recorded.
                    </p>
                  )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Recent activity */}
      <section className="bg-surface border border-border rounded-[22px] p-6 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold text-text">Recent Activity</h2>
          <Activity size={19} className="text-primary" />
        </div>
        {overviewLoading.notifications ? (
          <p className="mt-4 text-sm text-muted">Loading recent activity…</p>
        ) : overviewErrors.notifications ? (
          <p role="alert" className="mt-4 text-sm text-rose">
            Recent activity unavailable: {overviewErrors.notifications}
          </p>
        ) : recentNotifications.length ? (
          <ul className="mt-4 divide-y divide-border">
            {recentNotifications.map((notification) => (
              <li key={notification.id} className="py-3 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold text-text">{notification.title}</p>
                <p className="mt-1 text-xs text-muted">{notification.body}</p>
                <time className="mt-1 block text-[11px] text-muted" dateTime={notification.createdAt}>
                  {formatDateTime(notification.createdAt, accountTimeZone)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">No recent activity is available.</p>
        )}
      </section>

      {/* Attendance and certificates */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-[22px] p-6 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold text-text">
              Practice Consistency
            </h2>
            <Activity size={19} className="text-primary" />
          </div>

          <p className="text-sm text-muted mt-2">
            Recorded attended classes during the past four weeks.
          </p>

          {overviewLoading.heatmap ? (
            <p className="mt-6 text-sm text-muted">Loading attendance activity…</p>
          ) : overviewErrors.heatmap ? (
            <p role="alert" className="mt-6 text-sm text-rose">
              Attendance activity unavailable: {overviewErrors.heatmap}
            </p>
          ) : Object.keys(practiceDays).length === 0 ? (
            <p className="mt-6 text-sm text-muted">
              No practice sessions recorded in this period.
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-7 gap-2">
              {Array.from({ length: 28 }).map((_, index) => {
                const day = addCalendarDays(todayKey, index - 27)
                const activity = practiceDays[day]
                const opacity = activity ? Math.min(0.95, 0.2 + activity.count * 0.2) : 0.12
                return (
                  <div
                    key={day}
                    className="aspect-square rounded-md border border-border"
                    style={{ backgroundColor: `rgba(71, 102, 74, ${opacity})` }}
                    title={`${day}: ${activity?.count || 0} classes, ${activity?.minutes || 0} recorded minutes`}
                  />
                )
              })}
            </div>
          )}
        </div>

        <div className="bg-surface border border-border rounded-[22px] p-6 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-semibold text-text">
                Your Next Milestone
              </h2>
              <Award size={20} className="text-primary" />
            </div>

            {overviewLoading.milestones ? (
              <p className="mt-6 text-sm text-muted">Loading milestone progress…</p>
            ) : overviewErrors.milestones ? (
              <p role="alert" className="mt-6 text-sm text-rose">
                Milestone progress unavailable: {overviewErrors.milestones}
              </p>
            ) : nextMilestone ? (
              <div className="mt-6 space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-tint text-amber flex items-center justify-center shrink-0">
                    <Award size={27} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-text">{nextMilestone.name}</p>
                    <p className="text-xs text-muted mt-1">
                      {nextMilestone.current} of {nextMilestone.target} {nextMilestone.unit || 'classes'}
                    </p>
                    <div className="mt-2 h-2 rounded-full bg-elevated overflow-hidden">
                      <div
                        className="h-2 rounded-full bg-primary"
                        style={{
                          width: `${Math.min(100, Math.max(0, nextMilestone.progressPercent || 0))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                {earnedCertificates.length > 0 && (
                  <p className="text-xs text-muted pt-2 border-t border-border">
                    {earnedCertificates.length} certificate{earnedCertificates.length === 1 ? '' : 's'} earned · Latest:{' '}
                    <span className="font-semibold text-text">
                      {earnedCertificates[0].milestone?.name || earnedCertificates[0].title}
                    </span>
                  </p>
                )}
              </div>
            ) : overview.milestones?.allMilestones?.length ? (
              <p className="mt-6 text-sm text-muted">
                All available milestones are complete
                {earnedCertificates.length > 0
                  ? ` (${earnedCertificates.length} certificate${earnedCertificates.length === 1 ? '' : 's'} earned).`
                  : '.'}
              </p>
            ) : (
              <p className="mt-6 text-sm text-muted">No milestone data is available yet.</p>
            )}
          </div>

          <Link
            to="/dashboard/certificates"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            View Certificates
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Quick actions */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-semibold text-text">
          Quick Actions
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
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
                className="bg-surface border border-border rounded-[20px] p-5 hover:border-primary/50 hover:-translate-y-0.5 transition-all shadow-sm dark:shadow-none"
              >
                <div className="w-10 h-10 rounded-xl bg-primary-tint text-primary flex items-center justify-center">
                  <Icon size={19} />
                </div>

                <h3 className="font-semibold text-sm text-text mt-4">
                  {action.title}
                </h3>

                <p className="text-xs text-muted mt-1">{action.description}</p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="pt-5 border-t border-border flex flex-col sm:flex-row justify-between gap-2 text-xs text-muted">
        <p>ZenFlow Student Portal</p>
        <p>Move with intention. Find your balance.</p>
      </footer>
    </div>
  )
}

export default Dashboard
