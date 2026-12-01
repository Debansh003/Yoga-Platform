
import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  Bell,
  Globe,
  User as UserIcon,
  CreditCard,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Sun,
  Moon,
} from 'lucide-react'

import { supabase } from '../../../services/supabase'
import { api } from '../../../lib/api'
import { useTheme } from '../../../hooks/useTheme'

export default function Topbar({
  user,
  unreadNotificationsCount = 0,
  onOpenSearch,
  onOpenNotifications,
}) {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false)
  const [locale, setLocale] = useState(user?.locale || 'en')

  const userMenuRef = useRef(null)
  const langMenuRef = useRef(null)

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target)
      ) {
        setIsUserMenuOpen(false)
      }

      if (
        langMenuRef.current &&
        !langMenuRef.current.contains(event.target)
      ) {
        setIsLangMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [])

  // Sign out
  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Sign out failed:', error)
      return
    }

    navigate('/login', { replace: true })
  }

  // Update language preference
  async function handleLanguageChange(lang) {
    setLocale(lang)
    setIsLangMenuOpen(false)

    try {
      await api.patch('/api/me', { locale: lang })
    } catch (error) {
      console.error('Could not update language preference:', error)
    }
  }

  const languages = [
    { code: 'en', label: 'English', native: 'English' },
    { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
    { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  ]

  const currentLang =
    languages.find((language) => language.code === locale) || languages[0]

  const firstName = user?.name?.split(' ')[0] || 'User'
  const initial = user?.name?.[0]?.toUpperCase() || 'U'

  return (
    <header className="sticky top-0 z-20 h-16 w-full border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 select-none shrink-0">

      {/* Global Search */}
      <div className="flex items-center gap-2 sm:gap-4 flex-1 max-w-md">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex-1 h-9 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] flex items-center justify-between text-xs sm:text-sm transition-all shadow-2xs group"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-4 h-4 text-[var(--text-subtle)] group-hover:text-[var(--text-primary)] shrink-0" />
            <span className="truncate">
              Search classes, instructors, poses...
            </span>
          </span>

          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">

        {/* Language Selector */}
        <div className="relative" ref={langMenuRef}>
          <button
            type="button"
            onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
            aria-label="Switch language"
            className="h-9 px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center gap-1.5 text-xs font-medium transition-colors shadow-2xs"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" />

            <span className="hidden sm:inline">
              {currentLang.native}
            </span>

            <ChevronDown className="w-3 h-3 text-[var(--text-subtle)]" />
          </button>

          {isLangMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg py-1.5 z-50">
              {languages.map((language) => (
                <button
                  key={language.code}
                  type="button"
                  onClick={() => handleLanguageChange(language.code)}
                  className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between transition-colors ${
                    locale === language.code
                      ? 'text-[var(--primary-sage)] font-semibold bg-[var(--sage-tint)]/60'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span>{language.native}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {language.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-9 h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 stroke-[1.8]" />
          ) : (
            <Moon className="w-4 h-4 stroke-[1.8]" />
          )}
        </button>

        {/* Notification Bell */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label="Open notifications"
          className="relative w-9 h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center transition-colors shadow-2xs"
        >
          <Bell className="w-4 h-4 stroke-[1.8]" />

          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--negative-rose)] ring-2 ring-[var(--bg-surface)] animate-pulse" />
          )}
        </button>

        {/* Desktop User Menu */}
        <div className="relative hidden md:block" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 p-1 pl-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-colors shadow-2xs"
          >
            <div className="w-7 h-7 rounded-lg bg-[var(--sage-tint)] text-[var(--sage-tint-icon)] font-bold text-xs flex items-center justify-center">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
              ) : (
                initial
              )}
            </div>

            <span className="hidden lg:inline text-xs font-semibold text-[var(--text-primary)] max-w-[120px] truncate">
              {firstName}
            </span>

            <ChevronDown className="w-3 h-3 text-[var(--text-subtle)]" />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-2 z-50">

              {/* User Information */}
              <div className="p-2 border-b border-[var(--border-hairline)] mb-1">
                <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {user?.name || 'User'}
                </p>

                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {user?.email}
                </p>

                <span className="inline-block mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[var(--sage-tint)] text-[var(--sage-tint-icon)]">
                  {user?.role}
                </span>
              </div>

              <Link
                to="/dashboard/settings"
                onClick={() => setIsUserMenuOpen(false)}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <UserIcon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Profile & Account</span>
              </Link>

              <Link
                to="/dashboard/membership"
                onClick={() => setIsUserMenuOpen(false)}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <CreditCard className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Membership & Credits</span>
              </Link>

              {user?.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[var(--primary-sage)] hover:bg-[var(--sage-tint)] font-semibold"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Console</span>
                </Link>
              )}

              <div className="border-t border-[var(--border-hairline)] my-1" />

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[var(--negative-rose)] hover:bg-[var(--negative-rose-tint)]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

