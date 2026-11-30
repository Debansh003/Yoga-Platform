import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Download,
  Video,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api'

const tabs = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'waitlisted', label: 'Waitlisted' },
]

function formatTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function icsEscape(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

function toIcsDate(value) {
  return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function Bookings() {
  const [activeTab, setActiveTab] = useState('upcoming')
  const [cancellingId, setCancellingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()
  const { data, isLoading, isError, error: loadError } = useQuery({
    queryKey: ['student-bookings'],
    queryFn: () => api.get('/api/me/bookings'),
  })

  const bookings = data?.bookings || []
  const waitlist = data?.waitlist || []
  const bookingGroups = {
    upcoming: bookings.filter((booking) => booking.bucket === 'upcoming'),
    past: bookings.filter((booking) => booking.bucket === 'past'),
    cancelled: bookings.filter((booking) => booking.bucket === 'cancelled'),
    waitlisted: waitlist,
  }

  async function cancelBooking(booking) {
    setCancellingId(booking.id)
    setError('')
    setMessage('')
    try {
      const result = await api.delete(`/api/bookings/${booking.id}`)
      setMessage(result.message || 'Booking cancelled.')
      await queryClient.invalidateQueries({ queryKey: ['student-bookings'] })
    } catch (cancelError) {
      setError(cancelError.message || 'Unable to cancel this booking.')
    } finally {
      setCancellingId(null)
    }
  }

  function downloadCalendar() {
    const events = bookingGroups.upcoming.map((booking) => [
      'BEGIN:VEVENT',
      `UID:${icsEscape(booking.id)}@yogaplatform`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(booking.startsAt)}`,
      `DTEND:${toIcsDate(booking.endsAt)}`,
      `SUMMARY:${icsEscape(booking.classTitle)}`,
      `DESCRIPTION:${icsEscape(`Instructor: ${booking.instructor.name}`)}`,
      'END:VEVENT',
    ].join('\r\n'))
    const calendarContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Yoga Platform//Bookings//EN',
      'CALSCALE:GREGORIAN',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n')
    const blob = new Blob([calendarContent], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'yoga-platform-bookings.ics'
    link.click()
    URL.revokeObjectURL(url)
  }

  const visibleItems = bookingGroups[activeTab] || []

  return (
    <main className="min-h-screen bg-[#F5F6F0] text-[#29352F]">
      <header className="bg-white border-b border-[#E5E9E1] px-5 sm:px-8 py-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-2 text-xs text-[#829087] mb-3">
            <Link to="/dashboard" className="hover:text-[#47664A]">Dashboard</Link>
            <span>/</span>
            <span className="text-[#47664A] font-semibold">My Bookings</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-outfit text-3xl sm:text-4xl font-semibold">My Bookings & Waitlist</h1>
              <p className="text-sm text-[#829087] mt-2 max-w-xl">Review your confirmed bookings and waitlist entries from your account.</p>
            </div>
            <button type="button" onClick={downloadCalendar} disabled={!bookingGroups.upcoming.length} className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#D1DBCF] bg-white text-sm font-semibold hover:bg-[#F4F7F1] disabled:opacity-50">
              <Download size={16} /> Export Calendar
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-5 sm:p-8 space-y-6">
        {(error || isError) && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || loadError.message || 'Unable to load your bookings.'}</div>}
        {message && <div role="status" className="rounded-xl border border-[#cbd8c8] bg-[#edf3e9] px-4 py-3 text-sm text-[#47634a]">{message}</div>}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Upcoming Classes', value: bookingGroups.upcoming.length, icon: CalendarDays },
            { label: 'Past Classes', value: bookingGroups.past.length, icon: CalendarPlus },
            { label: 'Cancelled Classes', value: bookingGroups.cancelled.length, icon: XCircle },
            { label: 'Waitlist Entries', value: bookingGroups.waitlisted.length, icon: Clock },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div key={item.label} className="bg-white border border-[#E5E9E1] rounded-2xl p-5">
                <div className="w-10 h-10 rounded-xl bg-[#EAF1E7] text-[#47664A] flex items-center justify-center"><Icon size={19} /></div>
                <p className="font-outfit text-2xl font-semibold mt-4">{isLoading || isError ? '—' : item.value}</p>
                <p className="text-xs text-[#829087] mt-1">{item.label}</p>
              </div>
            )
          })}
        </section>

        <section className="bg-white border border-[#E5E9E1] rounded-2xl overflow-hidden">
          <div className="border-b border-[#E5E9E1] px-4 sm:px-6 pt-4">
            <div className="flex items-center gap-2 overflow-x-auto">
              {tabs.map((tab) => (
                <button key={tab.value} type="button" onClick={() => setActiveTab(tab.value)} className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 ${activeTab === tab.value ? 'border-[#47664A] text-[#47664A]' : 'border-transparent text-[#829087] hover:text-[#29352F]'}`}>
                  {tab.label} ({isLoading || isError ? '—' : bookingGroups[tab.value].length})
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {isLoading ? <p className="py-12 text-center text-sm text-[#829087]" role="status">Loading your bookings…</p> : isError ? <p className="py-12 text-center text-sm text-red-700">Bookings could not be loaded.</p> : visibleItems.length ? (
              <div className="space-y-4">
                {visibleItems.map((item) => {
                  const isWaitlist = activeTab === 'waitlisted'
                  return (
                    <article key={item.id} className="border border-[#E5E9E1] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-outfit text-lg font-semibold">{item.classTitle}</h2>
                          {isWaitlist && <span className="text-xs rounded-full bg-[#F5F0DE] text-[#8D7438] px-2.5 py-1">{item.spotOpened ? 'Spot opened' : `Waitlist #${item.position}`}</span>}
                          {!isWaitlist && <span className="text-xs rounded-full bg-[#EAF1E7] text-[#47664A] px-2.5 py-1">{item.status.toLowerCase()}</span>}
                        </div>
                        <p className="text-sm text-[#718075] mt-2">{formatTime(item.startsAt)} – {new Date(item.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        <p className="text-xs text-[#829087] mt-1">Instructor: {item.instructor.name}{item.creditDeducted ? ` · ${item.creditDeducted} credit used` : ''}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {isWaitlist ? (
                          <Link to="/dashboard/schedule" className="px-4 py-2.5 rounded-xl bg-[#47664A] text-white text-sm font-semibold hover:bg-[#3B563E]">
                            {item.spotOpened ? 'Book opened spot' : 'View schedule'}
                          </Link>
                        ) : activeTab === 'upcoming' && (
                          <>
                            {item.status === 'BOOKED' && item.sessionStatus === 'LIVE' && (
                              <Link to={`/dashboard/live/${item.sessionId}`} className="px-4 py-2.5 rounded-xl bg-[#47664A] text-white text-sm font-semibold">
                                Join Live Class
                              </Link>
                            )}
                            <button type="button" disabled={cancellingId === item.id} onClick={() => cancelBooking(item)} className="px-4 py-2.5 rounded-xl border border-[#D1DBCF] text-sm font-semibold text-[#7a5550] disabled:opacity-50">
                              {cancellingId === item.id ? 'Cancelling…' : 'Cancel booking'}
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="min-h-[280px] flex items-center justify-center p-8">
                <div className="max-w-md text-center">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-[#EAF1E7] text-[#47664A] flex items-center justify-center mb-5">
                    {activeTab === 'cancelled' ? <XCircle size={30} /> : activeTab === 'waitlisted' ? <Clock size={30} /> : <CalendarPlus size={30} />}
                  </div>
                  <h2 className="font-outfit text-xl font-semibold">No {activeTab} sessions</h2>
                  <p className="text-sm text-[#829087] mt-3">{activeTab === 'upcoming' ? 'Browse the schedule to book an available session.' : `There are no ${activeTab} records on your account.`}</p>
                  <Link to="/dashboard/schedule" className="inline-flex items-center gap-2 mt-6 px-5 py-3 rounded-xl bg-[#47664A] text-white text-sm font-semibold">Explore Schedule</Link>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="bg-white border border-[#E5E9E1] rounded-2xl p-6">
          <div className="flex items-center gap-3">
            <Video size={20} className="text-[#47664A]" />
            <h2 className="font-outfit font-semibold">Cancellation and session access</h2>
          </div>
          <p className="text-sm text-[#829087] mt-3">A booking made with a class credit returns that credit only when cancelled at least two hours before the session. A session link is shown only when one is configured; video conferencing is not assumed to be available.</p>
        </section>
      </div>
    </main>
  )
}

export default Bookings
