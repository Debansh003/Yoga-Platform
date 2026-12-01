import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock,
  Info,
  Leaf,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { supabase } from '../../../services/supabase'
import { useTheme } from '../../../hooks/useTheme'

export function AdminHeader({
  adminEmail,
  adminName,
  role,
  subRole = 'SUPER_ADMIN',
  currentSectionLabel = 'Executive Metrics',
  alerts = [],
  onOpenJump,
}) {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()

  const [idleSeconds, setIdleSeconds] = useState(900)
  const [isAlertsOpen, setIsAlertsOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const alertsRef = useRef(null)
  const userMenuRef = useRef(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIdleSeconds((previous) => (previous > 0 ? previous - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const handleOutside = (event) => {
      if (alertsRef.current && !alertsRef.current.contains(event.target)) {
        setIsAlertsOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const resetIdleTimer = () => {
    setIdleSeconds(900)
  }

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true)
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      navigate('/admin/login', { replace: true })
    } catch (error) {
      console.error('Error signing out:', error)
    } finally {
      setIsLoggingOut(false)
    }
  }

  const minutes = Math.floor(idleSeconds / 60)
  const seconds = idleSeconds % 60

  const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID || ''
  const isTestMode = razorpayKey.startsWith('rzp_test_') || import.meta.env.DEV
  const initial = adminName?.[0]?.toUpperCase() || adminEmail?.[0]?.toUpperCase() || 'A'
  const firstName = adminName?.split(' ')[0] || 'Admin'
  const hasActionableAlerts = alerts.some(
    (item) => item.type === 'warning' || item.type === 'critical',
  )

  return (
    <header className="sticky top-0 z-20 h-16 w-full border-b border-border-hairline bg-surface/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand mobile link + Environment + Quick Jump */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
        <Link
          to="/admin"
          className="md:hidden w-8 h-8 rounded-full bg-primary-tint text-sage-tint-icon flex items-center justify-center shrink-0"
          aria-label="ZenFlow Admin Home"
        >
          <Leaf className="w-4 h-4" />
        </Link>

        <button
          type="button"
          onClick={onOpenJump}
          className="flex-1 h-9 px-3.5 rounded-xl border border-border-subtle bg-canvas hover:bg-elevated text-muted flex items-center justify-between text-xs sm:text-sm transition-all shadow-2xs group cursor-pointer min-w-0 max-w-sm"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-4 h-4 text-text-subtle group-hover:text-text shrink-0" />
            <span className="truncate">Jump to ({currentSectionLabel})…</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-surface border border-border-subtle rounded-md">
            ⌘K
          </kbd>
        </button>

        {isTestMode ? (
          <span className="hidden sm:inline-flex items-center rounded-full border border-amber/30 bg-amber-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber shrink-0">
            TEST MODE
          </span>
        ) : (
          <span className="hidden sm:inline-flex items-center rounded-full border border-primary/30 bg-primary-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary shrink-0">
            PRODUCTION
          </span>
        )}

        <span className="hidden lg:inline-flex items-center gap-1 rounded-full bg-elevated border border-border px-2.5 py-0.5 text-[10px] font-mono font-bold text-text shrink-0">
          <ShieldCheck className="w-3 h-3 text-primary" />
          {subRole || role}
        </span>
      </div>

      {/* Right: Idle timer, Theme toggle, Live alerts, Profile dropdown */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div className="hidden xl:flex items-center gap-2 px-3 h-9 rounded-xl bg-canvas border border-border-subtle text-xs">
          <Clock className="w-3.5 h-3.5 text-muted" />
          <span className="text-muted font-mono text-[11px]">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={resetIdleTimer}
            title="Reset displayed idle countdown"
            className="text-primary hover:underline font-semibold text-[11px] cursor-pointer"
          >
            Reset
          </button>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-9 h-9 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-text flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Live Operational Alerts */}
        <div className="relative" ref={alertsRef}>
          <button
            type="button"
            onClick={() => setIsAlertsOpen((previous) => !previous)}
            aria-label="Operational alerts"
            aria-expanded={isAlertsOpen}
            className="relative w-9 h-9 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-text flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
          >
            <Bell className="w-4 h-4 stroke-[1.8]" />
            {hasActionableAlerts && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber ring-2 ring-surface animate-pulse" />
            )}
          </button>

          {isAlertsOpen && (
            <div className="absolute right-0 mt-1.5 w-80 rounded-2xl border border-border-subtle bg-surface shadow-xl p-4 space-y-3 z-50 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-border-hairline">
                <span className="font-heading text-sm font-semibold text-text">
                  Operational Alerts ({alerts.length})
                </span>
                <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">
                  Live telemetry
                </span>
              </div>

              {alerts.length ? (
                <div className="space-y-2">
                  {alerts.map((alert) => {
                    const isWarn = alert.type === 'warning' || alert.type === 'critical'
                    const Icon = isWarn ? AlertTriangle : Info
                    return (
                      <Link
                        key={alert.id || alert.title}
                        to={alert.href || '/admin'}
                        onClick={() => setIsAlertsOpen(false)}
                        className={`block rounded-xl border p-3 transition-colors ${
                          isWarn
                            ? 'border-amber/30 bg-amber-tint/70 hover:bg-amber-tint'
                            : 'border-border-hairline bg-canvas/70 hover:bg-elevated'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold text-text">
                            <Icon
                              size={14}
                              className={isWarn ? 'text-amber shrink-0' : 'text-primary shrink-0'}
                            />
                            {alert.title}
                          </span>
                          <ChevronRight size={14} className="text-muted shrink-0" />
                        </div>
                        <p className="mt-1 text-[11px] text-muted leading-relaxed">
                          {alert.description}
                        </p>
                      </Link>
                    )
                  })}
                </div>
              ) : (
                <p className="py-4 text-center text-muted">
                  All monitored subsystems report normal status.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Desktop Profile Dropdown */}
        <div className="relative hidden md:block" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-xl border border-border-subtle bg-surface hover:bg-elevated transition-colors shadow-2xs cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-primary-tint text-sage-tint-icon font-bold text-xs flex items-center justify-center">
              {initial}
            </div>
            <span className="hidden lg:inline text-xs font-semibold text-text max-w-[120px] truncate">
              {firstName}
            </span>
            <ChevronDown className="w-3 h-3 text-text-subtle" />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-border-subtle bg-surface shadow-xl py-2 z-50">
              <div className="px-4 py-2.5 border-b border-border-hairline">
                <p className="text-sm font-semibold text-text truncate">{adminName || 'Administrator'}</p>
                <p className="text-xs text-muted truncate font-mono">{adminEmail}</p>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">
                  {role || 'ADMIN'}
                </span>
              </div>
              <div className="py-1">
                <Link
                  to="/admin/audit"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="block px-4 py-2 text-xs font-medium text-text hover:bg-elevated"
                >
                  Security Audit Ledger
                </Link>
                <Link
                  to="/admin/health"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="block px-4 py-2 text-xs font-medium text-text hover:bg-elevated"
                >
                  Webhook Telemetry
                </Link>
                <Link
                  to="/dashboard"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="block px-4 py-2 text-xs font-medium text-text hover:bg-elevated"
                >
                  Open Student Portal
                </Link>
              </div>
              <div className="border-t border-border-hairline pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose hover:bg-rose-tint/50 cursor-pointer"
                >
                  <LogOut size={15} />
                  {isLoggingOut ? 'Signing out…' : 'Sign Out'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
