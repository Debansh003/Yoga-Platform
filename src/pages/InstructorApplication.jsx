import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap, Send, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import { api } from '../lib/api'

const SPECIALTIES = ['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK']
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'pa', label: 'Punjabi' },
]

export default function InstructorApplication() {
  const [application, setApplication] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({
    bio: '',
    specialties: [],
    certifications: '',
    yearsExperience: '',
    languages: [],
    timezone: 'Asia/Kolkata',
    photoUrl: '',
    introVideoUrl: '',
    socialLinksText: '',
  })

  useEffect(() => {
    let active = true
    api.get('/api/instructor-applications/me')
      .then(({ application: existing }) => {
        if (!active) return
        setApplication(existing)
        if (existing) {
          setForm({
            bio: existing.bio || '',
            specialties: existing.specialties || [],
            certifications: (existing.certifications || []).join(', '),
            yearsExperience: existing.yearsExperience ?? '',
            languages: existing.languages || [],
            timezone: existing.timezone || 'Asia/Kolkata',
            photoUrl: existing.photoUrl || '',
            introVideoUrl: existing.introVideoUrl || '',
            socialLinksText: existing.socialLinks ? JSON.stringify(existing.socialLinks, null, 2) : '',
          })
        }
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const toggleValue = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: previous[field].includes(value)
        ? previous[field].filter((item) => item !== value)
        : [...previous[field], value],
    }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        ...form,
        socialLinks: form.socialLinksText.trim() ? JSON.parse(form.socialLinksText) : null,
        certifications: form.certifications.split(',').map((value) => value.trim()).filter(Boolean),
        yearsExperience: form.yearsExperience === '' ? undefined : Number(form.yearsExperience),
      }
      const response = application?.approvalStatus === 'REJECTED'
        ? await api.patch('/api/instructor-applications/me', payload)
        : await api.post('/api/instructor-applications', payload)
      setApplication(response.application)
      setNotice('Your instructor application is pending review.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="p-6 text-sm text-[var(--text-muted)]">Loading instructor application...</div>

  const status = application?.approvalStatus
  if (status === 'PENDING') {
    return <StatusCard icon={Clock} title="Application pending" tone="amber" text="An administrator is reviewing your application. You remain a student until approval." application={application} />
  }
  if (status === 'APPROVED') {
    return <StatusCard icon={CheckCircle2} title="Application approved" tone="green" text="Your instructor account is active." application={application}>
      <Link to="/instructor" className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-sage)] px-4 py-2.5 text-sm font-semibold text-white">Open Instructor Dashboard</Link>
    </StatusCard>
  }
  if (status === 'SUSPENDED') {
    return <StatusCard icon={AlertCircle} title="Instructor account suspended" tone="red" text="Your instructor account is suspended. Instructor functionality is unavailable." application={application} />
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[var(--sage-tint)] p-3 text-[var(--primary-sage)]"><GraduationCap /></div>
          <div><h1 className="font-outfit text-2xl font-bold">{status === 'REJECTED' ? 'Resubmit Instructor Application' : 'Become an Instructor'}</h1><p className="text-sm text-[var(--text-muted)]">Share your teaching experience for administrator review.</p></div>
        </div>
      </header>
      {status === 'REJECTED' && <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><XCircle className="w-4 h-4 mt-0.5" /><div><p>Your previous application was rejected. You can revise and resubmit it.</p>{application?.rejectionReason && <p className="mt-1 font-medium">Reason: {application.rejectionReason}</p>}</div></div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</div>}
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <label className="block text-sm font-medium">Professional bio<textarea required minLength={20} maxLength={2000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] p-3" rows={5} /></label>
        <fieldset><legend className="mb-2 text-sm font-medium">Yoga specialties</legend><div className="flex flex-wrap gap-2">{SPECIALTIES.map((value) => <button type="button" key={value} onClick={() => toggleValue('specialties', value)} className={`rounded-full border px-3 py-1.5 text-xs ${form.specialties.includes(value) ? 'border-[var(--primary-sage)] bg-[var(--sage-tint)] text-[var(--primary-sage)]' : 'border-[var(--border-hairline)]'}`}>{value}</button>)}</div></fieldset>
        <label className="block text-sm font-medium">Certifications<input value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} placeholder="RYT 200, Prenatal Yoga" className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] px-3 py-2.5" /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Years of experience<input type="number" min="0" max="80" value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] px-3 py-2.5" /></label>
          <label className="block text-sm font-medium">Timezone<input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] px-3 py-2.5" /></label>
        </div>
        <label className="block text-sm font-medium">Social links (JSON)<textarea value={form.socialLinksText} onChange={(e) => setForm({ ...form, socialLinksText: e.target.value })} placeholder={'{"website":"https://example.com","instagram":"https://instagram.com/profile"}'} className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] p-3 font-mono text-xs" rows={3} /></label>
        <fieldset><legend className="mb-2 text-sm font-medium">Languages</legend><div className="flex flex-wrap gap-2">{LANGUAGES.map(({ value, label }) => <button type="button" key={value} onClick={() => toggleValue('languages', value)} className={`rounded-full border px-3 py-1.5 text-xs ${form.languages.includes(value) ? 'border-[var(--primary-sage)] bg-[var(--sage-tint)] text-[var(--primary-sage)]' : 'border-[var(--border-hairline)]'}`}>{label}</button>)}</div></fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Profile photo URL<input type="url" value={form.photoUrl} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] px-3 py-2.5" /></label>
          <label className="block text-sm font-medium">Intro video URL<input type="url" value={form.introVideoUrl} onChange={(e) => setForm({ ...form, introVideoUrl: e.target.value })} className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] px-3 py-2.5" /></label>
        </div>
        <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-sage)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Send className="w-4 h-4" />{saving ? 'Submitting...' : status === 'REJECTED' ? 'Resubmit Application' : 'Submit Application'}</button>
      </form>
    </div>
  )
}

function StatusCard({ icon: Icon, title, tone, text, application, children }) {
  const colors = tone === 'green' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : tone === 'red' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'
  return <div className={`mx-auto max-w-2xl space-y-4 rounded-2xl border p-8 ${colors}`}><div className="flex items-center gap-3"><Icon className="w-6 h-6" /><h1 className="font-outfit text-2xl font-bold">{title}</h1></div><p className="text-sm">{text}</p>{application?.specialties?.length > 0 && <p className="text-xs"><strong>Specialties:</strong> {application.specialties.join(', ')}</p>}<div className="pt-2">{children}</div></div>
}
