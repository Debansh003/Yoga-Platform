
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Video, ArrowLeft, Clock, User, AlertCircle, LoaderCircle, ExternalLink } from 'lucide-react'
import { api } from '../lib/api'

function Live() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [meetingUrl, setMeetingUrl] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const isInstructorSession = window.location.pathname.startsWith('/instructor/')
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState(id ? '' : 'A live session ID is required.')

  useEffect(() => {
    let active = true

    async function loadSession() {
      try {
        const data = await api.get(isInstructorSession ? `/api/instructor/sessions/${id}` : `/api/sessions/${id}`)
        const currentSession = data.session || data
        if (active) {
          setSession(currentSession)
          setMeetingUrl(currentSession.videoRoomUrl || '')
        }
        if (!isInstructorSession && currentSession.status === 'LIVE') {
          const joinResult = await api.post(`/api/sessions/${id}/join`, {})
          if (active) setMeetingUrl(joinResult.meetingUrl || '')
        }
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    if (id) loadSession()

    return () => { active = false }
  }, [id, isInstructorSession])

  async function runInstructorAction(path, method = 'post', body = {}) {
    setActionBusy(true)
    setActionError('')
    setNotice('')
    try {
      const result = method === 'patch'
        ? await api.patch(path, body)
        : await api.post(path, body)
      setNotice(result.success ? 'Session updated.' : '')
      const refreshed = await api.get(`/api/instructor/sessions/${id}`)
      const currentSession = refreshed.session || refreshed
      setSession(currentSession)
      setMeetingUrl(currentSession.videoRoomUrl || '')
    } catch (actionError) {
      setActionError(actionError.message || 'Unable to update this session.')
    } finally {
      setActionBusy(false)
    }
  }

  function saveMeetingLink(event) {
    event.preventDefault()
    return runInstructorAction(`/api/instructor/sessions/${id}/meeting-link`, 'patch', { meetingUrl })
  }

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
          <p className="text-xs text-gray-500 mt-3">Check your booking, membership, and session status, then try again.</p>
        </div>
      ) : (
        <section className="space-y-5">
          <div className="bg-[#18231b] rounded-3xl aspect-video flex flex-col items-center justify-center text-white p-6 text-center">
            <Video size={42} className="text-[#b6c9b4]" />
            <h2 className="text-xl font-semibold mt-4">{session?.title || session?.class?.title || 'Live Yoga Session'}</h2>
            <p className="text-sm text-gray-300 mt-2">{session?.status || 'Session status unavailable'}</p>
            {!isInstructorSession && session?.status === 'LIVE' && meetingUrl && (
              <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#354d39]">
                <ExternalLink size={16} /> Join external meeting
              </a>
            )}
          </div>

          {isInstructorSession && (
            <div className="bg-white border border-[#e6ebe3] rounded-2xl p-5 space-y-4">
              <h2 className="font-semibold text-[#354d39]">Instructor session controls</h2>
              {session?.status === 'SCHEDULED' && (
                <>
                  <form onSubmit={saveMeetingLink} className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="url"
                      required
                      value={meetingUrl}
                      onChange={(event) => setMeetingUrl(event.target.value)}
                      placeholder="https://meet.google.com/... or https://zoom.us/..."
                      aria-label="External meeting URL"
                      className="min-w-0 flex-1 rounded-xl border border-[#D1DBCF] px-4 py-3 text-sm"
                    />
                    <button type="submit" disabled={actionBusy} className="rounded-xl border border-[#D1DBCF] px-4 py-3 text-sm font-semibold disabled:opacity-50">
                      Save meeting link
                    </button>
                  </form>
                  <button
                    type="button"
                    disabled={actionBusy || !session?.videoRoomUrl}
                    onClick={() => runInstructorAction(`/api/instructor/sessions/${id}/start`)}
                    className="rounded-xl bg-[#47664A] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Start live session
                  </button>
                </>
              )}
              {session?.status === 'LIVE' && (
                <div className="flex flex-wrap items-center gap-3">
                  {session.videoRoomUrl && <a href={session.videoRoomUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[#D1DBCF] px-4 py-3 text-sm font-semibold"><ExternalLink size={16} /> Open meeting provider</a>}
                  <button type="button" disabled={actionBusy} onClick={() => runInstructorAction(`/api/instructor/sessions/${id}/complete`)} className="rounded-xl bg-[#47664A] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                    End live session
                  </button>
                </div>
              )}
              {['COMPLETED', 'CANCELLED'].includes(session?.status) && <p className="text-sm text-gray-600">This session is {session.status.toLowerCase()} and can no longer be started.</p>}
              {notice && <p role="status" className="text-sm text-[#47664A]">{notice}</p>}
              {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
            </div>
          )}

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
