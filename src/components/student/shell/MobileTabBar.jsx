
import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Calendar,
  BookmarkCheck,
  CheckCircle2,
  MoreHorizontal,
  CreditCard,
  Award,
  Video,
  BookOpen,
  Sparkles,
  Bot,
  Settings,
  X,
  Lock,
  User as UserIcon,
  LogOut,
  Sun,
  Moon,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react'

import { supabase } from '../../../services/supabase'

export default function MobileTabBar({
  user,
  hasActivePlan = false,
  todayBookingsCount = 0,
}) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const [isDark, setIsDark] = useState(false)

  // Read the existing theme class.
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'))
  }, [])

  function toggleTheme() {
    const nextTheme = !isDark

    setIsDark(nextTheme)
    document.documentElement.classList.toggle('dark', nextTheme)

    try {
      localStorage.setItem(
        'zenflow_theme',
        nextTheme ? 'dark' : 'light'
      )
    } catch {
      // LocalStorage unavailable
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

  const mainTabs = [
    {
      id: 'overview',
      label: 'Overview',
      href: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'schedule',
      label: 'Schedule',
      href: '/dashboard/schedule',
      icon: Calendar,
    },
    {
      id: 'bookings',
      label: 'Bookings',
      href: '/dashboard/bookings',
      icon: BookmarkCheck,
      badge: todayBookingsCount > 0 ? todayBookingsCount : undefined,
    },
    {
      id: 'attendance',
      label: 'Attendance',
      href: '/dashboard/attendance',
      icon: CheckCircle2,
    },
  ]

  const moreItems = [
    {
      id: 'membership',
      label: 'Membership & Credits',
      href: '/dashboard/membership',
      icon: CreditCard,
    },
    {
      id: 'certificates',
      label: 'Certificates',
      href: '/dashboard/certificates',
      icon: Award,
    },
    {
      id: 'recordings',
      label: 'Class Recordings',
      href: '/dashboard/recordings',
      icon: Video,
      locked: !hasActivePlan,
    },
    {
      id: 'journal',
      label: 'Mindfulness Journal',
      href: '/dashboard/journal',
      icon: BookOpen,
    },
    {
      id: 'poses',
      label: 'Pose Library',
      href: '/dashboard/poses',
      icon: Sparkles,
    },
    {
      id: 'assistant',
      label: 'AI Wellness Assistant',
      href: '/dashboard/assistant',
      icon: Bot,
    },
    {
      id: 'instructor-application',
      label: 'Become an Instructor',
      href: '/dashboard/instructor-application',
      icon: GraduationCap,
    },
    {
      id: 'settings',
      label: 'Settings & Profile',
      href: '/dashboard/settings',
      icon: Settings,
    },
  ]

  const isMoreActive = moreItems.some((item) =>
    pathname.startsWith(item.href)
  )

  return (
    <>
      {/* Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-hairline)] px-2 flex items-center justify-around select-none shadow-lg"
      >
        {mainTabs.map((tab) => {
          const isActive =
            tab.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(tab.href)

          const Icon = tab.icon

          return (
            <Link
              key={tab.id}
              to={tab.href}
              className={`flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 transition-colors relative ${
                isActive
                  ? 'text-[var(--primary-sage)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? 'stroke-[2.2]' : 'stroke-[1.8]'
                  }`}
                />

                {tab.badge && (
                  <span className="absolute -top-1 -right-2 px-1 py-0.5 rounded-full text-[9px] font-bold bg-[var(--primary-sage)] text-[var(--on-primary)] leading-none">
                    {tab.badge}
                  </span>
                )}
              </div>

              <span className="text-[10px] mt-0.5 tracking-tight font-figtree">
                {tab.label}
              </span>
            </Link>
          )
        })}

        {/* More Button */}
        <button
          type="button"
          onClick={() => setIsMoreOpen(!isMoreOpen)}
          aria-expanded={isMoreOpen}
          aria-label="More navigation items"
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 transition-colors ${
            isMoreActive || isMoreOpen
              ? 'text-[var(--primary-sage)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <MoreHorizontal className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] mt-0.5 tracking-tight font-figtree">
            More
          </span>
        </button>
      </nav>

      {/* More Options Bottom Sheet */}
      {isMoreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation options"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsMoreOpen(false)
            }
          }}
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/40 backdrop-blur-sm animate-in fade-in"
        >
          <div className="w-full bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] rounded-t-3xl p-5 pb-8 shadow-2xl max-h-[85vh] overflow-y-auto font-figtree animate-in slide-in-from-bottom">

            {/* Sheet Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)] mb-4">
              <span className="font-outfit font-bold text-base text-[var(--text-primary)]">
                More Options
              </span>

              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User Profile */}
            {user && (
              <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] mb-3 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--sage-tint)] text-[var(--sage-tint-icon)] font-outfit font-bold text-base flex items-center justify-center shrink-0">
                    {user.name ? user.name[0].toUpperCase() : 'U'}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[var(--text-primary)] truncate font-outfit">
                      {user.name || 'Student'}
                    </p>

                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {user.email}
                    </p>
                  </div>

                  {user.role && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--sage-tint)] text-[var(--primary-sage)] shrink-0">
                      {user.role}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-hairline)]">
                  <Link
                    to="/dashboard/settings"
                    onClick={() => setIsMoreOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-medium"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[var(--primary-sage)]" />
                    My Account
                  </Link>

                  <Link
                    to="/dashboard/membership"
                    onClick={() => setIsMoreOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-medium"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                    Membership
                  </Link>
                </div>

                {user.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    onClick={() => setIsMoreOpen(false)}
                    className="flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-xl bg-[var(--sage-tint)]/60 text-xs text-[var(--primary-sage)] font-semibold border border-[var(--primary-sage)]/20"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Admin Console
                  </Link>
                )}
              </div>
            )}

            {/* Theme Toggle */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--accent-amber-tint)] flex items-center justify-center text-[var(--accent-amber)] shrink-0">
                  {isDark ? (
                    <Moon className="w-4 h-4" />
                  ) : (
                    <Sun className="w-4 h-4" />
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)] font-outfit">
                    Theme Appearance
                  </p>

                  <p className="text-[11px] text-[var(--text-muted)]">
                    {isDark ? 'Dark Mode' : 'Light Mode'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="w-10 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-0.5"
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[var(--primary-sage)] transition-transform ${
                    isDark ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Additional Navigation */}
            <div className="space-y-1 mb-3">
              <span className="text-[10px] uppercase font-outfit tracking-[0.2em] text-[var(--primary-sage)] font-bold px-2 block mb-1">
                Studio Sections
              </span>

              {moreItems.map((item) => {
                const isActive = pathname.startsWith(item.href)
                const Icon = item.icon

                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => setIsMoreOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${
                      isActive
                        ? 'bg-[var(--sage-tint)] text-[var(--primary-sage)] font-semibold'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isActive
                            ? 'bg-[var(--primary-sage)] text-[var(--on-primary)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      <span>{item.label}</span>
                    </div>

                    {item.locked ? (
                      <span className="flex items-center gap-1 text-[10px] text-[var(--text-subtle)]">
                        <Lock className="w-3 h-3" />
                        Plan required
                      </span>
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                    )}
                  </Link>
                )
              })}
            </div>

            {/* Sign Out */}
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[var(--negative-rose-tint)] text-[var(--negative-rose)] text-xs font-semibold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
