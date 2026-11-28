
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Video, ArrowLeft, Clock, User, AlertCircle, LoaderCircle } from 'lucide-react'
import { api } from '../lib/api'

function Live() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState(id ? '' : 'A live session ID is required.')

  useEffect(() => {
    let active = true

    async function loadSession() {
      try {
        const isInstructorSession = window.location.pathname.startsWith('/instructor/')
        const data = await api.get(isInstructorSession ? `/api/instructor/sessions/${id}` : `/api/sessions/${id}`)
        if (active) setSession(data.session || data)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    if (id) loadSession()

    return () => { active = false }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center gap-3 text-gray-500">
        <LoaderCircle className="animate-spin" /> Loading live room...
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <button onClick={() => navigate(window.location.pathname.startsWith('/instructor/') ? '/instructor/live' : '/dashboard/schedule')} className="flex items-center gap-2 text-sm text-[#58765b]">
        <ArrowLeft size={16} /> Back to Schedule
      </button>

      <header>
        <p className="text-xs font-bold tracking-widest text-[#78947a]">LIVE PRACTICE</p>
        <h1 className="text-3xl font-bold text-[#354d39] mt-2">Live Yoga Room</h1>
        <p className="text-sm text-gray-500 mt-2">Join your scheduled instructor-led practice session.</p>
      </header>

      {error ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
          <AlertCircle size={32} className="mx-auto text-amber-600" />
          <h2 className="font-bold text-[#354d39] mt-4">Live session unavailable</h2>
          <p className="text-sm text-gray-600 mt-2">{error}</p>
          <p className="text-xs text-gray-500 mt-3">The session API and live-room integration have not been migrated yet.</p>
        </div>
      ) : (
        <section className="space-y-5">
          <div className="bg-[#18231b] rounded-3xl aspect-video flex flex-col items-center justify-center text-white p-6 text-center">
            <Video size={42} className="text-[#b6c9b4]" />
            <h2 className="text-xl font-semibold mt-4">{session?.title || session?.class?.title || 'Live Yoga Session'}</h2>
            <p className="text-sm text-gray-300 mt-2">Video room integration will appear here.</p>
          </div>

          <div className="bg-white border border-[#e6ebe3] rounded-2xl p-5 grid sm:grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <User className="text-[#78947a]" />
              <div>
                <p className="text-xs text-gray-400">Instructor</p>
                <p className="text-sm font-semibold text-[#354d39]">{session?.instructor?.name || session?.instructorName || 'Not available'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="text-[#78947a]" />
              <div>
                <p className="text-xs text-gray-400">Session time</p>
                <p className="text-sm font-semibold text-[#354d39]">{session?.startTime ? new Date(session.startTime).toLocaleString() : 'Not available'}</p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

export default Live
