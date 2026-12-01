import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Leaf,
  LogOut,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../../services/supabase'
import { ADMIN_NAV_GROUPS } from './adminNav'

export function AdminSidebar({
  isCollapsed = false,
  onToggleCollapse,
  pendingApplicationsCount = 0,
}) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Admin logout failed:', error)
      return
    }
    navigate('/admin/login', { replace: true })
  }

  return (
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
          to="/admin"
          className="flex items-center gap-3 group min-w-0"
          title={isCollapsed ? 'ZenFlow Admin Console' : undefined}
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
                Admin Console
              </span>
            </div>
          )}
        </Link>

        {isCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="absolute -right-3 top-5 w-6 h-6 rounded-full border border-border-subtle bg-surface text-muted hover:text-text hover:bg-elevated shadow-xs flex items-center justify-center transition-all cursor-pointer z-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="w-7 h-7 rounded-lg border border-border-subtle bg-elevated text-muted hover:text-text flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.groupName} className="space-y-0.5">
            {!isCollapsed && (
              <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-text-subtle">
                {group.groupName}
              </p>
            )}

            {group.items.map((item) => {
              const Icon = item.icon
              const isActive = item.end
                ? pathname === item.href
                : pathname.startsWith(item.href)
              const badgeCount =
                item.badgeKey === 'pendingApplications' && pendingApplicationsCount > 0
                  ? pendingApplicationsCount
                  : null

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  title={isCollapsed ? item.label : undefined}
                  className={`group flex items-center rounded-xl text-sm font-medium transition-all relative ${
                    isCollapsed ? 'justify-center px-0 py-2 w-full' : 'gap-3 px-3 py-1.5'
                  } ${
                    isActive
                      ? 'bg-primary-tint text-primary font-semibold shadow-2xs'
                      : 'text-muted hover:text-text hover:bg-elevated'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive ? 'text-primary' : 'text-muted group-hover:text-text'
                    }`}
                  >
                    <Icon className="w-4 h-4 stroke-[1.9]" />
                  </div>

                  {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}

                  {!isCollapsed && badgeCount !== null && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber text-white leading-none">
                      {badgeCount}
                    </span>
                  )}

                  {isCollapsed && badgeCount !== null && (
                    <span className="absolute top-2 right-4 w-2 h-2 rounded-full bg-amber ring-2 ring-surface" />
                  )}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Footer */}
      <div className="p-2.5 border-t border-border-hairline space-y-1 shrink-0">
        <Link
          to="/dashboard"
          title={isCollapsed ? 'Student Portal' : undefined}
          className={`flex items-center rounded-xl text-xs font-medium text-muted hover:text-text hover:bg-elevated transition-colors ${
            isCollapsed ? 'justify-center py-2.5' : 'justify-between px-3 py-2'
          }`}
        >
          {!isCollapsed && <span>Student Portal</span>}
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title={isCollapsed ? 'Exit Admin Session' : undefined}
          className={`w-full flex items-center rounded-xl text-xs font-semibold text-rose hover:bg-rose-tint/60 transition-colors cursor-pointer ${
            isCollapsed ? 'justify-center py-2.5' : 'gap-2 px-3 py-2'
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span>Exit Admin Session</span>}
        </button>
      </div>
    </aside>
  )
}
