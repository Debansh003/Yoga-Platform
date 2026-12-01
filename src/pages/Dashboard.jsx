import { useEffect, useState } from 'react'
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
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { useUserState } from '../hooks/useUserState'
import GettingStartedChecklist from '../components/onboarding/GettingStartedChecklist'

function Dashboard() {
  const { userState } = useUserState()
  const [authUser, setAuthUser] = useState(null)

  useEffect(() => {
    let active = true
    supabase.auth.getUser().then(({ data }) => {
      if (active && data?.user) setAuthUser(data.user)
    })
    return () => {
      active = false
    }
  }, [])

  const displayName =
    userState?.user?.name ||
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    authUser?.email?.split('@')[0] ||
    'Student'

  const hasActivePlan = Boolean(userState?.flags?.hasActivePlan)
  const hasActiveTrial = Boolean(userState?.flags?.hasActiveTrial)
  const creditsRemaining = userState?.trial?.creditsRemaining

  const stats = [
    { label: 'Classes Attended', value: '0', icon: Activity },
    { label: 'Practice Hours', value: '0', icon: Clock },
    { label: 'Current Streak', value: '0 days', icon: Flame },
    { label: 'Achievements', value: '0', icon: Award },
  ]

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
              Your practice starts here.
            </h2>

            <p className="text-sm text-white/75 mt-2 max-w-md">
              You haven&apos;t booked a class yet. Explore our sessions and find
              the right practice for your day.
            </p>
          </div>

          <Link
            to="/dashboard/schedule"
            className="relative inline-flex items-center gap-2 text-sm font-semibold mt-7 hover:underline"
          >
            Find a class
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
              {hasActiveTrial
                ? '7-Day Free Trial'
                : hasActivePlan
                  ? 'Active Membership'
                  : 'No active plan'}
            </h2>

            <p className="text-sm text-muted mt-2">
              {hasActivePlan
                ? creditsRemaining !== null && creditsRemaining !== undefined
                  ? `${creditsRemaining} class credit(s) available on your account.`
                  : 'Unlimited live class access is active on your plan.'
                : 'Choose a membership to access available yoga classes.'}
            </p>
          </div>

          <Link
            to="/dashboard/membership"
            className="mt-6 flex items-center justify-center gap-2 w-full py-3 rounded-[14px] bg-primary-tint text-primary font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            {hasActivePlan ? 'Manage Membership' : 'Explore Memberships'}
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

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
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
              </div>
            )
          })}
        </div>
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
            Your attendance history will appear here as you attend classes.
          </p>

          <div className="mt-6 grid grid-cols-7 gap-2">
            {Array.from({ length: 28 }).map((_, index) => (
              <div
                key={index}
                className="aspect-square rounded-md bg-elevated border border-border"
                title="No attendance recorded"
              />
            ))}
          </div>

          <p className="text-[11px] text-muted mt-4">
            No practice sessions recorded yet.
          </p>
        </div>

        <div className="bg-surface border border-border rounded-[22px] p-6 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-semibold text-text">
                Your Next Milestone
              </h2>
              <Award size={20} className="text-primary" />
            </div>

            <div className="mt-7 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-tint text-amber flex items-center justify-center shrink-0">
                <Award size={27} />
              </div>

              <div>
                <p className="font-semibold text-sm text-text">
                  First Practice Certificate
                </p>
                <p className="text-xs text-muted mt-1">
                  Start attending classes to earn your first milestone.
                </p>
              </div>
            </div>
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

                <p className="text-xs text-muted mt-1">
                  {action.description}
                </p>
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
