
import {
  LayoutDashboard,
  Calendar,
  BookmarkCheck,
  CreditCard,
  CheckCircle2,
  Award,
  Video,
  BookOpen,
  Sparkles,
  Bot,
  Settings,
  Lock,
  ChevronLeft,
  ChevronRight,
  Leaf,
  GraduationCap,
} from 'lucide-react'

import { Link, useLocation } from 'react-router-dom'

const navItems = [
  {
    id: 'overview',
    name: 'Overview',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'schedule',
    name: 'Schedule',
    href: '/dashboard/schedule',
    icon: Calendar,
  },
  {
    id: 'bookings',
    name: 'My Bookings',
    href: '/dashboard/bookings',
    icon: BookmarkCheck,
    hasBadge: true,
  },
  {
    id: 'membership',
    name: 'Membership',
    href: '/dashboard/membership',
    icon: CreditCard,
  },
  {
    id: 'attendance',
    name: 'Attendance',
    href: '/dashboard/attendance',
    icon: CheckCircle2,
  },
  {
    id: 'certificates',
    name: 'Certificates',
    href: '/dashboard/certificates',
    icon: Award,
  },
  {
    id: 'recordings',
    name: 'Recordings',
    href: '/dashboard/recordings',
    icon: Video,
    requiresPlan: true,
  },
  {
    id: 'journal',
    name: 'Journal',
    href: '/dashboard/journal',
    icon: BookOpen,
  },
  {
    id: 'poses',
    name: 'Pose Library',
    href: '/dashboard/poses',
    icon: Sparkles,
  },
  {
    id: 'assistant',
    name: 'AI Assistant',
    href: '/dashboard/assistant',
    icon: Bot,
  },
  {
    id: 'instructor-application',
    name: 'Become an Instructor',
    href: '/dashboard/instructor-application',
    icon: GraduationCap,
  },
  {
    id: 'settings',
    name: 'Settings',
    href: '/dashboard/settings',
    icon: Settings,
  },
]

export default function Sidebar({
  isCollapsed,
  onToggleCollapse,
  hasActivePlan = false,
  todayBookingsCount = 0,
}) {
  const { pathname } = useLocation()

  return (
    <aside
      className={`hidden md:flex flex-col bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] transition-all duration-300 h-screen sticky top-0 shrink-0 z-30 select-none ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-16 flex items-center border-b border-[var(--border-hairline)] shrink-0 ${
          isCollapsed
            ? 'justify-center relative px-2'
            : 'justify-between px-4'
        }`}
      >
        <Link
          to="/dashboard"
          className="flex items-center gap-3 group min-w-0"
          title={isCollapsed ? 'ZenFlow Yoga Studio' : undefined}
        >
          <div className="w-9 h-9 rounded-full bg-[var(--sage-tint)] text-[var(--sage-tint-icon)] flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
            <Leaf className="w-4 h-4 text-[var(--sage-tint-icon)] stroke-[2]" />
          </div>

          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-outfit font-bold text-base text-[var(--text-primary)] tracking-tight leading-none truncate">
                ZenFlow
              </span>
              <span className="font-figtree text-[10px] tracking-[0.2em] font-semibold text-[var(--primary-sage)] uppercase mt-0.5">
                Yoga Studio
              </span>
            </div>
          )}
        </Link>

        {/* Collapse / Expand */}
        {isCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="absolute -right-3 top-5 w-6 h-6 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shadow-xs flex items-center justify-center transition-all cursor-pointer z-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="w-7 h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-0.5 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {navItems.map((item) => {
          const isActive =
            item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(item.href)

          const Icon = item.icon
          const badge =
            item.hasBadge && todayBookingsCount > 0
              ? todayBookingsCount
              : undefined

          const isLocked = item.requiresPlan && !hasActivePlan

          return (
            <Link
              key={item.id}
              to={item.href}
              title={isCollapsed ? item.name : undefined}
              className={`group flex items-center rounded-xl font-figtree text-sm font-medium transition-all relative ${
                isCollapsed
                  ? 'justify-center px-0 py-2 w-full'
                  : 'gap-3 px-3 py-1.5'
              } ${
                isActive
                  ? 'bg-[var(--sage-tint)] text-[var(--primary-sage)] font-semibold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'text-[var(--primary-sage)]'
                    : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4 stroke-[1.8]" />
              </div>

              {!isCollapsed && (
                <span className="truncate flex-1">{item.name}</span>
              )}

              {/* Today's bookings badge */}
              {!isCollapsed && badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--primary-sage)] text-[var(--on-primary)] leading-none">
                  {badge}
                </span>
              )}

              {/* Collapsed badge indicator */}
              {isCollapsed && badge !== undefined && (
                <span className="absolute top-2 right-4 w-2 h-2 rounded-full bg-[var(--primary-sage)]" />
              )}

              {/* Locked membership feature */}
              {!isCollapsed && isLocked && (
                <Lock className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0 ml-auto" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* Studio Philosophy Footer */}
      {!isCollapsed && (
        <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 rounded-xl mx-2.5 mb-2.5 shrink-0">
          <p className="font-outfit text-[9px] tracking-[0.25em] font-bold text-[var(--primary-sage)] uppercase mb-0.5">
            MOVE WITH INTENTION
          </p>

          <p className="font-figtree text-[11px] text-[var(--text-muted)] leading-snug">
            Your mindful space for daily balance and growth.
          </p>
        </div>
      )}
    </aside>
  )
}
