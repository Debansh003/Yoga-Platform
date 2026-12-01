
import { useEffect, useState } from 'react'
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
  LogOut,
  Sparkles,
  Menu,
  X,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import GettingStartedChecklist from '../components/onboarding/GettingStartedChecklist'

function Dashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [signingOut, setSigningOut] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)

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
    { label: 'Classes Attended', value: '0', icon: Activity },
    { label: 'Practice Hours', value: '0', icon: Clock },
    { label: 'Current Streak', value: '0 days', icon: Flame },
    { label: 'Achievements', value: '0', icon: Award },
  ]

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
          <GettingStartedChecklist />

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
                  Your practice starts here.
                </h3>

                <p className="text-sm text-white/70 mt-2 max-w-md">
                  You haven't booked a class yet. Explore our sessions and
                  find the right practice for your day.
                </p>
              </div>

              <Link
                to="/dashboard/schedule"
                className="relative inline-flex items-center gap-2 text-sm font-semibold mt-7"
              >
                Find a class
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
                  No active plan
                </h3>

                <p className="text-sm text-[#829087] mt-2">
                  Choose a membership to access available yoga classes.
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

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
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
                  </div>
                )
              })}
            </div>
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
                Your attendance history will appear here as you attend classes.
              </p>

              <div className="mt-6 grid grid-cols-7 gap-2">
                {Array.from({ length: 28 }).map((_, index) => (
                  <div
                    key={index}
                    className="aspect-square rounded-md bg-[#EDF0E9]"
                    title="No attendance recorded"
                  />
                ))}
              </div>

              <p className="text-[11px] text-[#89958B] mt-4">
                No practice sessions recorded yet.
              </p>
            </div>

            <div className="bg-white border border-[#E5E9E1] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-outfit text-lg font-semibold">
                    Your Next Milestone
                  </h3>
                  <Award size={20} className="text-[#66816A]" />
                </div>

                <div className="mt-7 flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#F5F0DE] text-[#A68A43] flex items-center justify-center">
                    <Award size={27} />
                  </div>

                  <div>
                    <p className="font-semibold text-sm">
                      First Practice Certificate
                    </p>
                    <p className="text-xs text-[#829087] mt-1">
                      Start attending classes to earn your first milestone.
                    </p>
                  </div>
                </div>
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
