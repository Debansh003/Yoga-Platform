import { useEffect, useState } from 'react'
import {
  Award,
  Check,
  Clock,
  Globe,
  Image,
  Save,
  Sparkles,
  UserRound,
  Video,
} from 'lucide-react'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  DataState,
  Field,
  Notice,
  Page,
  Panel,
  StatusBadge,
  TextAreaField,
} from './components/InstructorUI'
import { useApiAction, useApiData } from './components/instructorUtils'

const SPECIALTIES = ['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK']
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'pa', label: 'Punjabi' },
]

export default function InstructorProfile() {
  const toast = useToast()
  const { data, loading, error, reload } = useApiData('/api/instructor/profile', {})
  const profile = data?.profile || {}

  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [specialties, setSpecialties] = useState([])
  const [certifications, setCertifications] = useState('')
  const [yearsExperience, setYearsExperience] = useState('')
  const [languages, setLanguages] = useState([])
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [photoUrl, setPhotoUrl] = useState('')
  const [introVideoUrl, setIntroVideoUrl] = useState('')
  const [isAcceptingNewClasses, setIsAcceptingNewClasses] = useState(true)
  const [socialLinksText, setSocialLinksText] = useState('')
  const action = useApiAction()

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setName(profile.name || '')
      setBio(profile.bio || '')
      setSpecialties(profile.specialties || [])
      setCertifications((profile.certifications || []).join(', '))
      setYearsExperience(profile.yearsExperience ?? '')
      setLanguages(profile.languages || [])
      setTimezone(profile.timezone || 'Asia/Kolkata')
      setPhotoUrl(profile.photoUrl || '')
      setIntroVideoUrl(profile.introVideoUrl || '')
      setIsAcceptingNewClasses(profile.isAcceptingNewClasses ?? true)
      setSocialLinksText(profile.socialLinks ? JSON.stringify(profile.socialLinks, null, 2) : '')
    }, 0)
    return () => window.clearTimeout(timer)
  }, [
    profile.name,
    profile.bio,
    profile.specialties,
    profile.certifications,
    profile.yearsExperience,
    profile.languages,
    profile.timezone,
    profile.photoUrl,
    profile.introVideoUrl,
    profile.isAcceptingNewClasses,
    profile.socialLinks,
  ])

  const toggleValue = (values, setValues, value) => {
    setValues(
      values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
    )
  }

  async function save(event) {
    event.preventDefault()
    try {
      const result = await action.run(
        '/api/instructor/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            bio,
            specialties,
            certifications: certifications
              .split(',')
              .map((value) => value.trim())
              .filter(Boolean),
            yearsExperience: yearsExperience === '' ? null : Number(yearsExperience),
            languages,
            timezone,
            photoUrl,
            introVideoUrl,
            isAcceptingNewClasses,
            socialLinks: socialLinksText.trim() ? JSON.parse(socialLinksText) : null,
          }),
        },
        'Instructor profile saved.',
      )
      if (result) {
        toast.success('Profile updated', 'Your public instructor details have been saved.')
        reload()
      }
    } catch {
      action.setError('Social links must be valid JSON.')
    }
  }

  return (
    <Page
      eyebrow="PUBLIC IDENTITY"
      title="Instructor Profile"
      description="Customize the bio, specialties, certifications, and availability badge shown to ZenFlow students."
      icon={UserRound}
    >
      <DataState loading={loading} error={error} onRetry={reload} />

      {!loading && !error && (
        <div className="grid gap-6 xl:grid-cols-3">
          {/* Live Profile Preview Card */}
          <aside className="xl:col-span-1 space-y-4">
            <Panel title="Student preview" icon={Sparkles}>
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-2xl bg-primary-tint text-primary font-heading font-bold text-xl flex items-center justify-center overflow-hidden shrink-0">
                    {photoUrl ? (
                      <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      name?.[0]?.toUpperCase() || 'I'
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading text-lg font-semibold text-text truncate">
                      {name || 'Instructor Name'}
                    </h3>
                    <p className="text-xs text-muted">
                      {yearsExperience !== '' ? `${yearsExperience} yrs teaching` : 'ZenFlow Instructor'}
                    </p>
                    <div className="mt-1.5">
                      <StatusBadge
                        status={isAcceptingNewClasses ? 'ACTIVE' : 'CANCELLED'}
                        label={isAcceptingNewClasses ? 'Accepting classes' : 'Paused'}
                      />
                    </div>
                  </div>
                </div>

                <p className="text-xs text-muted leading-relaxed">
                  {bio || 'Add your teaching philosophy, lineage, and what students can expect in class.'}
                </p>

                {specialties.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {specialties.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-primary-tint px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Panel>
          </aside>

          {/* Edit Form */}
          <div className="xl:col-span-2">
            <Panel title="Edit public profile" icon={UserRound}>
              <form onSubmit={save} className="space-y-5">
                <Field
                  label="Display name"
                  icon={UserRound}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />

                <TextAreaField
                  label="Teaching bio"
                  rows={5}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share your background, yoga style focus, and teaching approach…"
                />

                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Specialties
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALTIES.map((value) => {
                      const active = specialties.includes(value)
                      return (
                        <button
                          type="button"
                          key={value}
                          onClick={() => toggleValue(specialties, setSpecialties, value)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? 'border-primary bg-primary-tint text-primary'
                              : 'border-border-subtle bg-canvas text-muted hover:text-text'
                          }`}
                        >
                          {active && <Check size={12} />}
                          {value}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>

                <Field
                  label="Certifications (comma separated)"
                  icon={Award}
                  value={certifications}
                  onChange={(e) => setCertifications(e.target.value)}
                  placeholder="RYT-200, Yin Yoga Immersion, Pranayama"
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Years of experience"
                    icon={Clock}
                    type="number"
                    min="0"
                    max="80"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                  />
                  <Field
                    label="Timezone"
                    icon={Globe}
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  />
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Languages taught
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGES.map(({ value, label }) => {
                      const active = languages.includes(value)
                      return (
                        <button
                          type="button"
                          key={value}
                          onClick={() => toggleValue(languages, setLanguages, value)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? 'border-primary bg-primary-tint text-primary'
                              : 'border-border-subtle bg-canvas text-muted hover:text-text'
                          }`}
                        >
                          {active && <Check size={12} />}
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Profile photo URL"
                    icon={Image}
                    type="url"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                  />
                  <Field
                    label="Introductory video URL"
                    icon={Video}
                    type="url"
                    value={introVideoUrl}
                    onChange={(e) => setIntroVideoUrl(e.target.value)}
                  />
                </div>

                <TextAreaField
                  label="Social links (JSON)"
                  rows={3}
                  value={socialLinksText}
                  onChange={(e) => setSocialLinksText(e.target.value)}
                  placeholder={'{"website":"https://example.com","instagram":"https://instagram.com/profile"}'}
                  className="font-mono"
                />

                <label className="flex items-center justify-between gap-4 rounded-2xl border border-border-hairline bg-canvas/60 px-4 py-3 text-sm cursor-pointer">
                  <span>
                    <strong className="block text-text">Accepting new classes</strong>
                    <span className="text-xs text-muted">
                      Show students and studio admins that you are open for new class assignments.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={isAcceptingNewClasses}
                    onChange={(e) => setIsAcceptingNewClasses(e.target.checked)}
                    className="h-4 w-4 accent-[#48684B]"
                  />
                </label>

                <Notice>{action.error}</Notice>
                <Notice type="success">{action.success}</Notice>

                <div className="flex justify-end">
                  <Button type="submit" loading={action.loading}>
                    <Save size={16} /> Save Profile
                  </Button>
                </div>
              </form>
            </Panel>
          </div>
        </div>
      )}
    </Page>
  )
}
