
import { useEffect, useState } from 'react'
import {
  User,
  Settings as SettingsIcon,
  Bell,
  Shield,
  Lock,
  Check,
  Save,
  Download,
} from 'lucide-react'
import { supabase } from '../services/supabase'
import { api } from '../lib/api'

const availableGoals = [
  { id: 'flexibility', label: 'Flexibility & Mobility' },
  { id: 'stress_relief', label: 'Stress Relief & Calm' },
  { id: 'strength', label: 'Core & Muscular Strength' },
  { id: 'sleep', label: 'Better Sleep Quality' },
  { id: 'pranayama', label: 'Breathing & Lung Capacity' },
]

const tabs = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'preferences', label: 'Yoga Preferences', icon: SettingsIcon },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'privacy', label: 'Privacy & Data', icon: Lock },
]

function Settings() {
  const [activeSection, setActiveSection] = useState('profile')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [locale, setLocale] = useState('en')
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [experienceLevel, setExperienceLevel] = useState('BEGINNER')
  const [goals, setGoals] = useState(['flexibility', 'stress_relief'])
  const [emailNotifications, setEmailNotifications] = useState(true)
  const [classReminders, setClassReminders] = useState(true)
  const [whatsappReminders, setWhatsappReminders] = useState(false)
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await api.get('/api/me')
        const user = data.user || data

        setName(user.name || user.fullName || '')
        setEmail(user.email || '')
        setTimezone(user.timezone || 'Asia/Kolkata')
        setLocale(user.locale || 'en')
        setExperienceLevel(user.experienceLevel || 'BEGINNER')
        setGoals(user.goals || ['flexibility', 'stress_relief'])
      } catch (error) {
        setNotice(`${error.message} You can still edit the fields locally.`)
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
        : [...previous, id]
    )
  }

  async function saveSettings(event) {
    event.preventDefault()
    setSaving(true)
    setNotice('')

    try {
      await api.patch('/api/me', { name, timezone, locale, experienceLevel, goals })
      setNotice('Your profile preferences have been saved.')
    } catch (error) {
      setNotice(`${error.message} The backend API may not be migrated yet.`)
    } finally {
      setSaving(false)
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
      link.download = 'zenflow-personal-data'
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
        <p className="text-xs font-bold tracking-widest text-[#78947a]">ACCOUNT</p>
        <h1 className="text-3xl font-bold text-[#354d39] mt-2">Account Settings & Preferences</h1>
        <p className="text-sm text-gray-500 mt-2">Manage your identity, practice focus, notifications, timezone and security.</p>
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b border-[#e6ebe3] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold ${
                activeSection === tab.id
                  ? 'bg-[#58765b] text-white'
                  : 'text-gray-500 hover:bg-[#edf3e9]'
              }`}
            >
              <Icon size={15} /> {tab.label}
            </button>
          )
        })}
      </nav>

      {notice && <p className="rounded-xl bg-[#edf3e9] text-[#47634a] p-3 text-sm">{notice}</p>}
      {loading && <p className="text-sm text-gray-400">Loading account settings...</p>}

      <form onSubmit={saveSettings} className="bg-white border border-[#e6ebe3] rounded-3xl p-6 md:p-8 space-y-6">
        {activeSection === 'profile' && (
          <div className="space-y-5">
            <h2 className="font-bold text-lg text-[#354d39]">Personal Information</h2>

            <label className="block space-y-2 text-sm font-medium text-[#354d39]">
              Full Name
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[#e0e7dd] p-3 text-sm" />
            </label>

            <label className="block space-y-2 text-sm font-medium text-[#354d39]">
              Email Address
              <input type="email" disabled value={email} className="w-full rounded-xl border border-[#e0e7dd] bg-gray-50 p-3 text-sm text-gray-400" />
              <span className="block text-xs text-gray-400">To change your email address, contact platform security support.</span>
            </label>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-2 text-sm font-medium text-[#354d39]">
                Preferred Language
                <select value={locale} onChange={(e) => setLocale(e.target.value)} className="w-full rounded-xl border border-[#e0e7dd] p-3 bg-white text-sm">
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="pa">Punjabi</option>
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium text-[#354d39]">
                Display Timezone
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full rounded-xl border border-[#e0e7dd] p-3 bg-white text-sm">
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
            <h2 className="font-bold text-lg text-[#354d39]">Yoga Practice Profile</h2>

            <div>
              <p className="text-sm font-medium text-[#354d39] mb-3">Experience Level</p>
              <div className="grid grid-cols-3 gap-3">
                {['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((level) => (
                  <button key={level} type="button" onClick={() => setExperienceLevel(level)} className={`p-3 rounded-xl border text-xs font-semibold ${experienceLevel === level ? 'bg-[#edf3e9] border-[#78947a] text-[#354d39]' : 'border-[#e6ebe3] text-gray-500'}`}>
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-[#354d39] mb-3">Primary Mindfulness & Physical Goals</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {availableGoals.map((goal) => (
                  <button key={goal.id} type="button" onClick={() => toggleGoal(goal.id)} className={`flex items-center justify-between p-3 rounded-xl border text-sm text-left ${goals.includes(goal.id) ? 'bg-[#edf3e9] border-[#78947a] text-[#354d39]' : 'border-[#e6ebe3] text-gray-500'}`}>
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
            <h2 className="font-bold text-lg text-[#354d39]">Notification Channels</h2>
            {[
              ['Email Confirmations', 'Receive calendar receipts and booking confirmations', emailNotifications, setEmailNotifications],
              ['Class Reminders', 'Alerts before scheduled live sessions', classReminders, setClassReminders],
              ['WhatsApp Notifications', 'Session join links and reminders', whatsappReminders, setWhatsappReminders],
            ].map(([title, description, checked, setter]) => (
              <label key={title} className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#e6ebe3]">
                <span><strong className="block text-sm text-[#354d39]">{title}</strong><span className="text-xs text-gray-500">{description}</span></span>
                <input type="checkbox" checked={checked} onChange={(e) => setter(e.target.checked)} className="w-4 h-4 accent-[#58765b]" />
              </label>
            ))}
            <p className="text-xs text-gray-400">Notification preferences are currently held locally and are not persisted to the backend.</p>
          </div>
        )}

        {activeSection === 'security' && (
          <div className="space-y-5">
            <h2 className="font-bold text-lg text-[#354d39]">Security & Credentials</h2>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#e6ebe3] p-4">
              <div>
                <p className="font-semibold text-sm text-[#354d39]">Account Password</p>
                <p className="text-xs text-gray-500 mt-1">Password management is handled by Supabase Authentication.</p>
              </div>
              <button type="button" onClick={sendPasswordReset} className="rounded-xl border border-[#e0e7dd] px-4 py-2.5 text-sm text-[#58765b]">Send Reset Link</button>
            </div>
          </div>
        )}

        {activeSection === 'privacy' && (
          <div className="space-y-5">
            <h2 className="font-bold text-lg text-[#354d39]">Privacy, Data & GDPR</h2>
            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#e6ebe3]">
              <span><strong className="block text-sm text-[#354d39]">Community Leaderboard Opt-In</strong><span className="text-xs text-gray-500">Display your practice streak to inspire fellow yogis.</span></span>
              <input type="checkbox" checked={leaderboardOptIn} onChange={(e) => setLeaderboardOptIn(e.target.checked)} className="w-4 h-4 accent-[#58765b]" />
            </label>
            <button type="button" onClick={exportData} className="flex items-center gap-2 rounded-xl border border-[#e0e7dd] px-4 py-3 text-sm text-[#58765b]">
              <Download size={16} /> Export My Data
            </button>
            <p className="text-xs text-gray-400">Privacy preferences and data export require their backend endpoints to be migrated.</p>
          </div>
        )}

        {(activeSection === 'profile' || activeSection === 'preferences') && (
          <div className="border-t border-[#edf0eb] pt-5 flex justify-end">
            <button disabled={saving || loading} className="flex items-center gap-2 rounded-xl bg-[#58765b] text-white px-5 py-3 text-sm font-semibold disabled:opacity-50">
              <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}

export default Settings
