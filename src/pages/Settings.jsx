import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User,
  Settings as SettingsIcon,
  Bell,
  Shield,
  Lock,
  Check,
  Save,
  Download,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { api } from '../lib/api'
import { useI18n } from '../hooks/useI18n'
import { useOnboarding } from '../hooks/useOnboarding'
import { useUserState } from '../hooks/useUserState'

const availableGoals = [
  { id: 'flexibility', label: 'Flexibility & Mobility' },
  { id: 'stress_relief', label: 'Stress Relief & Calm' },
  { id: 'strength', label: 'Core & Muscular Strength' },
  { id: 'weight_management', label: 'Weight Management' },
  { id: 'better_sleep', label: 'Better Sleep Quality' },
  { id: 'posture', label: 'Posture & Alignment' },
  { id: 'mindfulness', label: 'Mindfulness & Breath' },
  { id: 'fitness', label: 'Overall Fitness' },
]

const tabs = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'preferences', label: 'Yoga Preferences', icon: SettingsIcon },
  { id: 'notifications', label: 'Notifications & Consent', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'privacy', label: 'Privacy & Data', icon: Lock },
]

function Settings() {
  const navigate = useNavigate()
  const { setLocale: setAppLocale, setTimezone: setAppTimezone } = useI18n()
  const { invalidateUserState } = useUserState({ enabled: false })
  const { restartOnboarding, isRestarting, eraseLimitations } = useOnboarding({
    includeLimitations: false,
    enabled: false,
  })

  const [activeSection, setActiveSection] = useState('profile')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [locale, setLocale] = useState('en')
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [experienceLevel, setExperienceLevel] = useState('BEGINNER')
  const [goals, setGoals] = useState([])
  const [hasLimitations, setHasLimitations] = useState(false)
  const [marketingOptIn, setMarketingOptIn] = useState(false)
  const [whatsappOptIn, setWhatsappOptIn] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await api.get('/api/me')
        const user = data.user || data

        setName(user.name || '')
        setEmail(user.email || '')
        setPhone(user.phone || '')
        setTimezone(user.timezone || 'Asia/Kolkata')
        setLocale(user.locale || 'en')
        setExperienceLevel(user.experienceLevel || 'BEGINNER')
        setGoals(user.goals || [])
        setHasLimitations(Boolean(user.hasLimitations))
        setMarketingOptIn(Boolean(user.marketingOptIn))
        setWhatsappOptIn(Boolean(user.whatsappOptIn))
      } catch (error) {
        setNotice(`${error.message} You can still edit fields locally.`)
      } finally {
        setLoading(false)
      }
    }

    loadSettings()
  }, [])

  function toggleGoal(id) {
    setGoals((previous) =>
      previous.includes(id)
        ? previous.filter((goal) => goal !== id)
        : [...previous, id],
    )
  }

  async function saveSettings(event) {
    event.preventDefault()
    setSaving(true)
    setNotice('')

    try {
      await api.patch('/api/me', {
        name,
        timezone,
        locale,
        experienceLevel,
        goals,
        phone: phone.trim() ? phone.trim() : null,
        marketingOptIn,
        whatsappOptIn,
      })
      setAppLocale(locale, { sync: false })
      setAppTimezone(timezone, { sync: false })
      await invalidateUserState()
      setNotice('Your profile preferences and consent settings have been saved.')
    } catch (error) {
      setNotice(error.message || 'Unable to save settings.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRetakeOnboarding() {
    setNotice('')
    try {
      await restartOnboarding()
      navigate('/onboarding?retake=1')
    } catch (error) {
      setNotice(error.message || 'Unable to reopen onboarding quiz.')
    }
  }

  async function handleEraseLimitations() {
    setNotice('')
    try {
      await eraseLimitations()
      setHasLimitations(false)
      setNotice('Your encrypted physical limitations data has been permanently erased.')
    } catch (error) {
      setNotice(error.message || 'Unable to erase limitations data.')
    }
  }

  async function sendPasswordReset() {
    if (!email) {
      setNotice('No email address is available for this account.')
      return
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    })

    setNotice(error ? error.message : 'Password reset instructions have been sent to your email.')
  }

  async function exportData() {
    try {
      const blob = await api.get('/api/me/export', { responseType: 'blob' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'zenflow-data-export.json'
      link.click()
      URL.revokeObjectURL(url)
      setNotice('Your data export has been downloaded.')
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-7">
      <header>
        <p className="text-xs font-bold tracking-widest text-primary">ACCOUNT</p>
        <h1 className="text-3xl font-heading font-bold text-text mt-2">
          Account Settings & Preferences
        </h1>
        <p className="text-sm text-muted mt-2">
          Manage your profile, practice preferences, consent, and personal data.
        </p>
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b border-border pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                activeSection === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'text-muted hover:bg-elevated'
              }`}
            >
              <Icon size={15} /> {tab.label}
            </button>
          )
        })}
      </nav>

      {notice && (
        <p role="status" className="rounded-xl bg-primary-tint/70 text-text p-3.5 text-sm border border-primary/30">
          {notice}
        </p>
      )}
      {loading && <p className="text-sm text-muted">Loading account settings...</p>}

      <form
        onSubmit={saveSettings}
        className="bg-surface border border-border rounded-3xl p-6 md:p-8 space-y-6"
      >
        {activeSection === 'profile' && (
          <div className="space-y-5">
            <h2 className="font-heading font-bold text-lg text-text">Personal Information</h2>

            <label className="block space-y-2 text-sm font-medium text-text">
              Full Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-elevated p-3 text-sm text-text"
              />
            </label>

            <label className="block space-y-2 text-sm font-medium text-text">
              Email Address
              <input
                type="email"
                disabled
                value={email}
                className="w-full rounded-xl border border-border-subtle bg-elevated/60 p-3 text-sm text-muted"
              />
            </label>

            <label className="block space-y-2 text-sm font-medium text-text">
              Phone Number (optional, for WhatsApp reminders)
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-elevated p-3 text-sm text-text"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-2 text-sm font-medium text-text">
                Preferred Language
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-elevated p-3 text-sm text-text"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="pa">Punjabi</option>
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium text-text">
                Display Timezone
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-elevated p-3 text-sm text-text"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/London">Europe/London</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {activeSection === 'preferences' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-heading font-bold text-lg text-text">Yoga Practice Profile</h2>
              <button
                type="button"
                onClick={handleRetakeOnboarding}
                disabled={isRestarting}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-xs font-semibold text-text hover:bg-primary-tint/50"
              >
                <RotateCcw size={14} />
                {isRestarting ? 'Reopening...' : 'Retake onboarding quiz'}
              </button>
            </div>

            <div>
              <p className="text-sm font-medium text-text mb-3">Experience Level</p>
              <div className="grid grid-cols-3 gap-3">
                {['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setExperienceLevel(level)}
                    className={`p-3 rounded-xl border text-xs font-semibold ${
                      experienceLevel === level
                        ? 'bg-primary-tint border-primary text-text'
                        : 'border-border text-muted'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-text mb-3">
                Primary Mindfulness & Physical Goals
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {availableGoals.map((goal) => (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => toggleGoal(goal.id)}
                    className={`flex items-center justify-between p-3 rounded-xl border text-sm text-left ${
                      goals.includes(goal.id)
                        ? 'bg-primary-tint border-primary text-text'
                        : 'border-border text-muted'
                    }`}
                  >
                    {goal.label}
                    {goals.includes(goal.id) && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeSection === 'notifications' && (
          <div className="space-y-5">
            <h2 className="font-heading font-bold text-lg text-text">
              Consent & Notification Preferences
            </h2>
            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-border">
              <span>
                <strong className="block text-sm text-text">WhatsApp Class Reminders</strong>
                <span className="text-xs text-muted">
                  Explicit opt-in to receive session reminders via WhatsApp (requires phone number).
                </span>
              </span>
              <input
                type="checkbox"
                checked={whatsappOptIn}
                onChange={(e) => setWhatsappOptIn(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-border">
              <span>
                <strong className="block text-sm text-text">Practice Tips & Marketing Updates</strong>
                <span className="text-xs text-muted">
                  Explicit opt-in for seasonal retreats, workshops, and studio updates.
                </span>
              </span>
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
            </label>
          </div>
        )}

        {activeSection === 'security' && (
          <div className="space-y-5">
            <h2 className="font-heading font-bold text-lg text-text">Security & Credentials</h2>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold text-sm text-text">Account Password</p>
                <p className="text-xs text-muted mt-1">
                  Password management is handled by Supabase Authentication.
                </p>
              </div>
              <button
                type="button"
                onClick={sendPasswordReset}
                className="rounded-xl border border-border-subtle px-4 py-2.5 text-sm text-primary font-medium"
              >
                Send Reset Link
              </button>
            </div>
          </div>
        )}

        {activeSection === 'privacy' && (
          <div className="space-y-5">
            <h2 className="font-heading font-bold text-lg text-text">Privacy, Data & DPDP/GDPR</h2>

            <div className="rounded-xl border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-text">Encrypted Health Limitations</p>
                <p className="text-xs text-muted mt-1">
                  {hasLimitations
                    ? 'You have encrypted limitation notes saved. You can update them by retaking onboarding or erase them now.'
                    : 'No health limitations are currently stored on your account.'}
                </p>
              </div>
              {hasLimitations && (
                <button
                  type="button"
                  onClick={handleEraseLimitations}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose bg-rose-tint px-3.5 py-2 text-xs font-semibold text-text shrink-0"
                >
                  <Trash2 size={14} />
                  Erase Limitations
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={exportData}
              className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-3 text-sm text-primary font-medium"
            >
              <Download size={16} /> Export My Data (JSON)
            </button>
          </div>
        )}

        {(activeSection === 'profile' ||
          activeSection === 'preferences' ||
          activeSection === 'notifications') && (
          <div className="border-t border-border pt-5 flex justify-end">
            <button
              disabled={saving || loading}
              className="flex items-center gap-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary px-5 py-3 text-sm font-semibold disabled:opacity-50"
            >
              <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}

export default Settings
