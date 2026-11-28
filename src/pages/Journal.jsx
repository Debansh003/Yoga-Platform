
import { useEffect, useState } from 'react'
import { BookOpen, Plus, Smile, Zap, Calendar, Trash2, TrendingUp } from 'lucide-react'
import { api } from '../lib/api'

const scaleOptions = {
  moodBefore: ['Stressed / Low', 'Fatigued', 'Neutral', 'Good', 'Calm & Peaceful'],
  moodAfter: ['Neutral', 'Uplifted', 'Blissful / Energized'],
  energyBefore: ['Sluggish', 'Tired', 'Moderate', 'Active', 'High Vitality'],
  energyAfter: ['Restored', 'Rejuvenated', 'Vibrant Prana'],
}

function Journal() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [moodBefore, setMoodBefore] = useState(3)
  const [moodAfter, setMoodAfter] = useState(5)
  const [energyBefore, setEnergyBefore] = useState(3)
  const [energyAfter, setEnergyAfter] = useState(4)
  const [note, setNote] = useState('')

  async function loadEntries() {
    setLoading(true)
    try {
      const data = await api.get('/api/journal')
      setEntries(data.entries || [])
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    api.get('/api/journal')
      .then((data) => {
        if (active) setEntries(data.entries || [])
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function saveEntry(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      await api.post('/api/journal', { moodBefore, moodAfter, energyBefore, energyAfter, note })
      setNote('')
      setFormOpen(false)
      await loadEntries()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteEntry(id) {
    if (!window.confirm('Delete this journal entry?')) return

    try {
      await api.delete(`/api/journal/${id}`)
      await loadEntries()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#78947a]">MINDFULNESS</p>
          <h1 className="text-3xl font-bold text-[#354d39] mt-2">Mindfulness & Progress Journal</h1>
          <p className="text-sm text-gray-500 mt-2">Track how your practice affects your mood, energy and inner calm.</p>
        </div>
        <button onClick={() => setFormOpen(!formOpen)} className="flex items-center gap-2 rounded-xl bg-[#58765b] text-white px-4 py-3 text-sm font-semibold">
          <Plus size={17} /> New Check-in
        </button>
      </header>

      {error && <p className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error}</p>}

      {formOpen && (
        <form onSubmit={saveEntry} className="bg-white border border-[#e6ebe3] rounded-3xl p-6 space-y-5">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-[#354d39]">Log Session Reflection</h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-sm text-gray-500">Cancel</button>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {[
              ['Mood before', moodBefore, setMoodBefore, scaleOptions.moodBefore],
              ['Mood after', moodAfter, setMoodAfter, scaleOptions.moodAfter],
              ['Energy before', energyBefore, setEnergyBefore, scaleOptions.energyBefore],
              ['Energy after', energyAfter, setEnergyAfter, scaleOptions.energyAfter],
            ].map(([label, value, setter, options]) => (
              <label key={label} className="block space-y-2 text-sm font-medium text-[#354d39] capitalize">
                {label}
                <select value={value} onChange={(e) => setter(Number(e.target.value))} className="w-full rounded-xl border border-[#e0e7dd] p-3 bg-white text-sm">
                  {options.map((option, index) => (
                    <option key={option} value={label.endsWith('after') && label.startsWith('mood') ? index + 3 : index + 1}>
                      {index + 1} — {option}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <label className="block space-y-2 text-sm font-medium text-[#354d39]">
            Personal Notes & Physical Sensations
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} placeholder="How did your body feel? Any breakthroughs with breath or postures?" className="w-full rounded-xl border border-[#e0e7dd] p-3 text-sm resize-y" />
          </label>

          <button disabled={saving} className="rounded-xl bg-[#58765b] text-white px-5 py-3 text-sm font-semibold disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Reflection'}
          </button>
        </form>
      )}

      <section className="rounded-3xl border border-[#e6ebe3] bg-[#f2f5ef] p-6">
        <div className="flex items-center gap-2 text-[#58765b]">
          <TrendingUp size={20} />
          <h2 className="font-bold">Practice Insights</h2>
        </div>
        <p className="text-sm text-gray-500 mt-2">Your mood and energy trends will appear here as journal entries accumulate.</p>
      </section>

      <section className="bg-white border border-[#e6ebe3] rounded-3xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <BookOpen className="text-[#78947a]" />
          <div>
            <h2 className="font-bold text-[#354d39]">Your Journal Entries</h2>
            <p className="text-xs text-gray-500">Your saved practice reflections.</p>
          </div>
        </div>

        {loading ? <p className="text-sm text-gray-400 py-8 text-center">Loading journal...</p> :
          entries.length === 0 ? (
            <div className="py-12 text-center">
              <Calendar size={30} className="mx-auto text-gray-300" />
              <h3 className="font-semibold text-[#354d39] mt-3">Your Journal is Waiting</h3>
              <p className="text-sm text-gray-500 mt-1">Log your first check-in to start tracking your practice.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => (
                <article key={entry.id} className="rounded-2xl border border-[#edf0eb] p-4">
                  <div className="flex justify-between gap-3">
                    <div className="flex flex-wrap gap-4 text-xs text-gray-500">
                      <span className="flex items-center gap-1"><Smile size={14} /> Mood: {entry.moodBefore} → {entry.moodAfter}</span>
                      <span className="flex items-center gap-1"><Zap size={14} /> Energy: {entry.energyBefore} → {entry.energyAfter}</span>
                    </div>
                    <button onClick={() => deleteEntry(entry.id)} aria-label="Delete entry" className="text-gray-400 hover:text-red-600"><Trash2 size={16} /></button>
                  </div>
                  {entry.note && <p className="text-sm text-[#354d39] mt-3 whitespace-pre-wrap">{entry.note}</p>}
                  <p className="text-xs text-gray-400 mt-3">{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}</p>
                </article>
              ))}
            </div>
          )}
      </section>
    </div>
  )
}

export default Journal
