import { useEffect, useState } from 'react'
import { Save, UserRound } from 'lucide-react'
import { useApiData, useApiAction, Page, Panel, Button, Field, Notice, DataState } from './components/InstructorUI'

const SPECIALTIES = ['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK']
const LANGUAGES = [{ value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }, { value: 'pa', label: 'Punjabi' }]

export default function InstructorProfile() {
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
  }, [profile.name, profile.bio, profile.specialties, profile.certifications, profile.yearsExperience, profile.languages, profile.timezone, profile.photoUrl, profile.introVideoUrl, profile.isAcceptingNewClasses, profile.socialLinks])

  const toggleValue = (values, setValues, value) => {
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value])
  }

  async function save(event) {
    event.preventDefault()
    try {
      const result = await action.run('/api/instructor/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          bio,
          specialties,
          certifications: certifications.split(',').map((value) => value.trim()).filter(Boolean),
          yearsExperience: yearsExperience === '' ? null : Number(yearsExperience),
          languages,
          timezone,
          photoUrl,
          introVideoUrl,
          isAcceptingNewClasses,
          socialLinks: socialLinksText.trim() ? JSON.parse(socialLinksText) : null,
        }),
      })
      if (result) reload()
    } catch {
      action.setError('Social links must be valid JSON.')
    }
  }

  return (
    <Page title="Instructor Profile" description="View and update the profile information shown to students." icon={UserRound}>
      <Panel title="Public profile">
        <DataState loading={loading} error={error} onRetry={reload} />
        {!loading && !error && (
          <form onSubmit={save} className="max-w-3xl space-y-5">
            <Field label="Display name" value={name} onChange={(event) => setName(event.target.value)} />
            <label className="block space-y-1.5 text-sm font-medium text-[#435347]">Bio<textarea rows="5" value={bio} onChange={(event) => setBio(event.target.value)} className="w-full rounded-xl border border-[#DCE5D9] p-3" /></label>
            <fieldset><legend className="mb-2 text-sm font-medium">Specialties</legend><div className="flex flex-wrap gap-2">{SPECIALTIES.map((value) => <button type="button" key={value} onClick={() => toggleValue(specialties, setSpecialties, value)} className={`rounded-full border px-3 py-1.5 text-xs ${specialties.includes(value) ? 'border-[#789779] bg-[#E8EFE5] text-[#47664A]' : 'border-[#DCE5D9]'}`}>{value}</button>)}</div></fieldset>
            <Field label="Certifications (comma separated)" value={certifications} onChange={(event) => setCertifications(event.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Years of experience" type="number" min="0" max="80" value={yearsExperience} onChange={(event) => setYearsExperience(event.target.value)} /><Field label="Timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} /></div>
            <fieldset><legend className="mb-2 text-sm font-medium">Languages</legend><div className="flex flex-wrap gap-2">{LANGUAGES.map(({ value, label }) => <button type="button" key={value} onClick={() => toggleValue(languages, setLanguages, value)} className={`rounded-full border px-3 py-1.5 text-xs ${languages.includes(value) ? 'border-[#789779] bg-[#E8EFE5] text-[#47664A]' : 'border-[#DCE5D9]'}`}>{label}</button>)}</div></fieldset>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Profile photo URL" type="url" value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} /><Field label="Introductory video URL" type="url" value={introVideoUrl} onChange={(event) => setIntroVideoUrl(event.target.value)} /></div>
            <label className="block space-y-1.5 text-sm font-medium text-[#435347]">Social links (JSON)<textarea value={socialLinksText} onChange={(event) => setSocialLinksText(event.target.value)} placeholder={'{"website":"https://example.com","instagram":"https://instagram.com/profile"}'} className="w-full rounded-xl border border-[#DCE5D9] p-3 font-mono text-xs" rows={3} /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isAcceptingNewClasses} onChange={(event) => setIsAcceptingNewClasses(event.target.checked)} />Accepting new classes</label>
            <Notice error={action.error} type="error">{action.error}</Notice>
            <Notice type="success">{action.success}</Notice>
            <Button type="submit" disabled={action.loading}><Save size={16} /> Save profile</Button>
          </form>
        )}
      </Panel>
    </Page>
  )
}
