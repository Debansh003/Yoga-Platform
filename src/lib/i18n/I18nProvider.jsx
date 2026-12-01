import { useCallback, useMemo, useState } from 'react'
import { api } from '../api'
import { I18nContext } from './context'
import { translations } from './translations'

function interpolate(template, params) {
  if (!params || typeof template !== 'string') return template
  return template.replace(/\{(\w+)\}/g, (_match, name) =>
    params[name] !== undefined ? String(params[name]) : `{${name}}`,
  )
}

function getInitialLocale(fallback) {
  try {
    const saved = localStorage.getItem('zenflow_locale')
    if (saved && ['en', 'hi', 'pa'].includes(saved)) return saved
  } catch {
    // ignore storage errors
  }
  return fallback
}

function getInitialTimezone(fallback) {
  try {
    const saved = localStorage.getItem('zenflow_timezone')
    if (saved) return saved
  } catch {
    // ignore storage errors
  }
  if (typeof Intl !== 'undefined') {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (detected) return detected
  }
  return fallback
}

export function I18nProvider({
  children,
  initialLocale = 'en',
  initialTimezone = 'Asia/Kolkata',
}) {
  const [locale, setLocaleState] = useState(() => getInitialLocale(initialLocale))
  const [timezone, setTimezoneState] = useState(() => getInitialTimezone(initialTimezone))

  const setLocale = useCallback((newLocale, { sync = true } = {}) => {
    if (!['en', 'hi', 'pa'].includes(newLocale)) return
    setLocaleState(newLocale)
    try {
      localStorage.setItem('zenflow_locale', newLocale)
    } catch {
      // ignore storage errors
    }
    if (sync) {
      api.patch('/api/me', { locale: newLocale }).catch(() => {})
    }
  }, [])

  const setTimezone = useCallback((newTimezone, { sync = true } = {}) => {
    setTimezoneState(newTimezone)
    try {
      localStorage.setItem('zenflow_timezone', newTimezone)
    } catch {
      // ignore storage errors
    }
    if (sync) {
      api.patch('/api/me', { timezone: newTimezone }).catch(() => {})
    }
  }, [])

  const t = useCallback(
    (key, fallbackOrParams, maybeParams) => {
      const fallback = typeof fallbackOrParams === 'string' ? fallbackOrParams : undefined
      const params =
        typeof fallbackOrParams === 'object' && fallbackOrParams !== null
          ? fallbackOrParams
          : maybeParams
      const raw =
        translations[locale]?.[key] ||
        translations.en[key] ||
        fallback ||
        key
      return interpolate(raw, params)
    },
    [locale],
  )

  const getLocaleCode = useCallback(
    () => (locale === 'hi' ? 'hi-IN' : locale === 'pa' ? 'pa-IN' : 'en-IN'),
    [locale],
  )

  const formatDate = useCallback(
    (dateInput, options = {}) => {
      const date = new Date(dateInput)
      if (Number.isNaN(date.getTime())) return ''
      return new Intl.DateTimeFormat(getLocaleCode(), {
        timeZone: timezone,
        dateStyle: options.dateStyle || 'medium',
        ...options,
      }).format(date)
    },
    [getLocaleCode, timezone],
  )

  const formatTime = useCallback(
    (dateInput, customTimezone) => {
      const date = new Date(dateInput)
      if (Number.isNaN(date.getTime())) return ''
      const timezoneToUse = customTimezone || timezone
      const formatted = new Intl.DateTimeFormat(getLocaleCode(), {
        timeZone: timezoneToUse,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(date)
      const timezoneLabel =
        timezoneToUse.split('/')[1]?.replaceAll('_', ' ') || timezoneToUse
      return `${formatted} (${timezoneLabel})`
    },
    [getLocaleCode, timezone],
  )

  const formatCurrency = useCallback(
    (paise, currency = 'INR') =>
      new Intl.NumberFormat(getLocaleCode(), {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(paise / 100),
    [getLocaleCode],
  )

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      formatDate,
      formatTime,
      formatCurrency,
      timezone,
      setTimezone,
    }),
    [locale, setLocale, t, formatDate, formatTime, formatCurrency, timezone, setTimezone],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
