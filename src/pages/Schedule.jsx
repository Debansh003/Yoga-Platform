
import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { USER_STATE_QUERY_KEY } from '../hooks/useUserState'
import {
  CalendarDays,
  Clock,
  Filter,
  Users,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react'
import { api } from '../lib/api'

const EMPTY_LIST = Object.freeze([])

function Schedule() {
  const queryClient = useQueryClient()
  const [selectedStyle, setSelectedStyle] = useState('ALL')
  const [selectedLevel, setSelectedLevel] = useState('ALL')
  const [selectedDuration, setSelectedDuration] = useState('ALL')
  const [openOnly, setOpenOnly] = useState(false)
  const [activeView, setActiveView] = useState('week')
  const [search, setSearch] = useState('')
  const [bookingId, setBookingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const filtersActive =
    selectedStyle !== 'ALL' ||
    selectedLevel !== 'ALL' ||
    selectedDuration !== 'ALL' ||
    openOnly ||
    search.trim() !== ''

  const clearFilters = () => {
    setSelectedStyle('ALL')
    setSelectedLevel('ALL')
    setSelectedDuration('ALL')
    setOpenOnly(false)
    setSearch('')
  }

  const sessionQuery = useQuery({
    queryKey: ['student-schedule', activeView, selectedStyle, selectedLevel, selectedDuration, openOnly],
    queryFn: async () => {
      const from = new Date()
      const days = activeView === 'day' ? 1 : activeView === 'week' ? 7 : 14
      const to = new Date(from.getTime() + days * 24 * 60 * 60 * 1000)
      const params = new URLSearchParams({
        from: from.toISOString(),
        to: to.toISOString(),
        ...(selectedStyle !== 'ALL' ? { style: selectedStyle } : {}),
        ...(selectedLevel !== 'ALL' ? { level: selectedLevel } : {}),
        ...(selectedDuration !== 'ALL' ? { duration: selectedDuration } : {}),
        ...(openOnly ? { openOnly: 'true' } : {}),
      })
      const result = await api.get(`/api/sessions?${params.toString()}`)
      return result.sessions || []
    },
  })
  const sessions = sessionQuery.data || EMPTY_LIST
  const displayedError = error || (sessionQuery.isError
    ? sessionQuery.error?.message || 'Unable to load sessions.'
    : '')

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return sessions
    return sessions.filter((session) =>
      [session.title, session.style, session.instructor.name].some((value) =>
        String(value || '').toLowerCase().includes(query)
      )
    )
  }, [search, sessions])

  async function bookSession(session) {
    setBookingId(session.id)
    setError('')
    setNotice('')
    try {
      const result = await api.post(`/api/sessions/${session.id}/book`, {})
      setNotice(result.waitlisted
        ? `You are on the waitlist${result.position ? ` at position ${result.position}` : ''}.`
        : 'Your booking is confirmed.')
      await Promise.all([
        sessionQuery.refetch(),
        queryClient.invalidateQueries({ queryKey: USER_STATE_QUERY_KEY }),
      ])
    } catch (bookingError) {
      setError(bookingError.message || 'Unable to book this session.')
    } finally {
      setBookingId(null)
    }
  }

  const styles = [
    { value: 'ALL', label: 'All Styles' },
    { value: 'VINYASA', label: 'Vinyasa Flow' },
    { value: 'HATHA', label: 'Hatha Yoga' },
    { value: 'YIN', label: 'Yin Yoga' },
    { value: 'POWER', label: 'Power Yoga' },
    { value: 'MEDITATION', label: 'Meditation & Pranayama' },
  ]

  const levels = [
    { value: 'ALL', label: 'All Levels' },
    { value: 'BEGINNER', label: 'Beginner' },
    { value: 'INTERMEDIATE', label: 'Intermediate' },
    { value: 'ADVANCED', label: 'Advanced' },
    { value: 'ALL_LEVELS', label: 'All Levels Welcome' },
  ]

  const durations = [
    { value: 'ALL', label: 'Any Length' },
    { value: 'short', label: 'Under 30 minutes' },
    { value: 'medium', label: '30–60 minutes' },
    { value: 'long', label: 'Over 60 minutes' },
  ]

  return (
    <div className="min-h-screen bg-[#F5F6F0] text-[#29352F]">

      {/* Header */}
      <header className="bg-white border-b border-[#E5E9E1] px-5 sm:px-8 py-5">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-2 text-xs text-[#829087] mb-3">
            <Link to="/dashboard" className="hover:text-[#47664A]">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-[#47664A] font-semibold">Schedule</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-[#66816A] mb-2">
                <CalendarDays size={17} />
                <span className="text-[11px] font-bold tracking-[0.2em] uppercase">
                  Find Your Practice
                </span>
              </div>

              <h1 className="font-outfit text-3xl sm:text-4xl font-semibold">
                Live Class Schedule
              </h1>

              <p className="text-sm text-[#829087] mt-2">
                Explore interactive yoga sessions led by certified instructors.
              </p>
            </div>

            {/* View selector */}
            <div className="flex items-center gap-1 p-1 bg-[#F3F5EF] border border-[#E2E8DF] rounded-xl">
              {['week', 'day', 'list'].map((view) => (
                <button
                  key={view}
                  onClick={() => setActiveView(view)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    activeView === view
                      ? 'bg-[#47664A] text-white shadow-sm'
                      : 'text-[#718075] hover:bg-white'
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 sm:p-8 space-y-6">

        {/* Search */}
        <div className="bg-white border border-[#E5E9E1] rounded-2xl p-4">
          <div className="flex items-center gap-3 px-3 py-3 rounded-xl bg-[#F7F8F4] border border-[#E5E9E1]">
            <Search size={18} className="text-[#829087]" />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search yoga styles or classes..."
              className="w-full bg-transparent outline-none text-sm text-[#29352F] placeholder:text-[#9AA59C]"
            />
          </div>
        </div>

        {/* Filters */}
        <section className="bg-white border border-[#E5E9E1] rounded-2xl p-5 sm:p-6 space-y-5">

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter size={17} className="text-[#66816A]" />
              <h2 className="font-outfit font-semibold">
                Filter Classes
              </h2>
            </div>

            {filtersActive && (
              <button
                onClick={clearFilters}
                className="text-xs font-semibold text-[#47664A] hover:underline"
              >
                Clear all filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">

            {/* Style */}
            <div>
              <label className="block text-xs font-semibold text-[#718075] mb-2">
                Yoga Style
              </label>

              <select
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value)}
                className="w-full px-3 py-3 rounded-xl border border-[#E0E7DD] bg-[#FAFBF8] text-sm outline-none focus:border-[#789879]"
              >
                {styles.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Level */}
            <div>
              <label className="block text-xs font-semibold text-[#718075] mb-2">
                Experience Level
              </label>

              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full px-3 py-3 rounded-xl border border-[#E0E7DD] bg-[#FAFBF8] text-sm outline-none focus:border-[#789879]"
              >
                {levels.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Duration */}
            <div>
              <label className="block text-xs font-semibold text-[#718075] mb-2">
                Class Duration
              </label>

              <select
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(e.target.value)}
                className="w-full px-3 py-3 rounded-xl border border-[#E0E7DD] bg-[#FAFBF8] text-sm outline-none focus:border-[#789879]"
              >
                {durations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#EDF0E9]">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => setOpenOnly(e.target.checked)}
                className="w-4 h-4 accent-[#47664A]"
              />
              Show classes with open spots only
            </label>

            <span className="text-xs text-[#829087]">
              {filtersActive ? 'Filters applied' : 'All classes'}
            </span>
          </div>
        </section>

        {/* Schedule navigation */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-outfit text-xl font-semibold">
              Browse Sessions
            </h2>
            <p className="text-xs text-[#829087] mt-1">
              {activeView === 'week'
                ? 'Weekly class calendar'
                : activeView === 'day'
                  ? 'Daily class view'
                  : 'All available sessions'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled
              className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#E0E7DD] bg-white text-[#829087] disabled:opacity-50"
              aria-label="Previous period"
            >
              <ChevronLeft size={17} />
            </button>

            <button
              disabled
              className="px-4 h-9 rounded-lg border border-[#E0E7DD] bg-white text-xs font-semibold text-[#718075] disabled:opacity-50"
            >
              Current week
            </button>

            <button
              disabled
              className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#E0E7DD] bg-white text-[#829087] disabled:opacity-50"
              aria-label="Next period"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </section>

        {displayedError && (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
            {displayedError}
            {displayedError.toLowerCase().includes('membership') || displayedError.toLowerCase().includes('credits') ? (
              <Link to="/dashboard/membership" className="ml-2 font-semibold underline">View plans</Link>
            ) : null}
          </div>
        )}
        {notice && <div role="status" className="bg-[#EAF1E7] border border-[#D1DBCF] rounded-xl p-4 text-sm text-[#47664A]">{notice}</div>}

        <section className="space-y-4">
          {sessionQuery.isLoading ? (
            <div className="bg-white border border-[#E5E9E1] rounded-2xl min-h-[280px] flex items-center justify-center text-sm text-[#829087]" role="status">
              Loading sessions…
            </div>
          ) : filteredSessions.length ? filteredSessions.map((session) => (
            <article key={session.id} className="bg-white border border-[#E5E9E1] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold tracking-wider uppercase rounded-full bg-[#EAF1E7] text-[#47664A] px-2.5 py-1">{session.style.replaceAll('_', ' ')}</span>
                  <span className="text-[10px] font-semibold rounded-full bg-[#F5F6F0] text-[#718075] px-2.5 py-1">{session.level.replaceAll('_', ' ')}</span>
                  {session.spotsStatus === 'FULL' && <span className="text-[10px] font-semibold rounded-full bg-[#F5F0DE] text-[#8D7438] px-2.5 py-1">Full</span>}
                </div>
                <h3 className="font-outfit text-xl font-semibold mt-3">{session.title}</h3>
                {session.description && <p className="text-sm text-[#829087] mt-1 line-clamp-2">{session.description}</p>}
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#718075] mt-4">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{new Date(session.startsAt).toLocaleDateString()}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock size={14} />{new Date(session.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {session.durationMin} min</span>
                  <span className="inline-flex items-center gap-1.5"><Users size={14} />{session.instructor.name}</span>
                  <span>{session.spotsRemaining} of {session.capacity} spots open</span>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row lg:flex-col gap-2 lg:min-w-40">
                {session.userState === 'BOOKED' ? (
                  <button disabled className="px-4 py-3 rounded-xl bg-[#EAF1E7] text-[#47664A] text-sm font-semibold">Booked</button>
                ) : session.userState === 'WAITLISTED' ? (
                  <button disabled className="px-4 py-3 rounded-xl bg-[#F5F0DE] text-[#8D7438] text-sm font-semibold">
                    Waitlisted{session.waitlistPosition ? ` #${session.waitlistPosition}` : ''}
                  </button>
                ) : (
                  <button type="button" disabled={bookingId === session.id || session.status === 'LIVE'} onClick={() => bookSession(session)} className="px-4 py-3 rounded-xl bg-[#47664A] text-white text-sm font-semibold hover:bg-[#3B563E] disabled:opacity-50">
                    {bookingId === session.id ? 'Booking…' : session.spotsRemaining ? 'Book session' : 'Join waitlist'}
                  </button>
                )}
                <Link to="/dashboard/membership" className="text-center px-4 py-2 text-xs font-semibold text-[#47664A] hover:underline">View plans</Link>
              </div>
            </article>
          )) : (
            <div className="bg-white border border-[#E5E9E1] rounded-2xl min-h-[280px] flex items-center justify-center p-8">
              <div className="max-w-md text-center">
                <CalendarDays size={30} className="mx-auto text-[#66816A]" />
                <h3 className="font-outfit text-xl font-semibold mt-4">No sessions found</h3>
                <p className="text-sm text-[#829087] mt-2">{search ? 'Try another search or clear the filters.' : 'There are no sessions in this period.'}</p>
                {filtersActive && <button onClick={clearFilters} className="mt-4 text-sm font-semibold text-[#47664A] hover:underline">Clear applied filters</button>}
              </div>
            </div>
          )}
        </section>

        {/* Information cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">

          <div className="bg-white border border-[#E5E9E1] rounded-2xl p-5">
            <div className="w-10 h-10 rounded-xl bg-[#EAF1E7] text-[#47664A] flex items-center justify-center mb-4">
              <Clock size={19} />
            </div>
            <h3 className="font-semibold text-sm">Flexible Sessions</h3>
            <p className="text-xs text-[#829087] mt-2">
              Review duration and availability from the published session details.
            </p>
          </div>

          <div className="bg-white border border-[#E5E9E1] rounded-2xl p-5">
            <div className="w-10 h-10 rounded-xl bg-[#F4F0E4] text-[#A68A43] flex items-center justify-center mb-4">
              <Users size={19} />
            </div>
            <h3 className="font-semibold text-sm">Expert Instructors</h3>
            <p className="text-xs text-[#829087] mt-2">
              Review the instructor listed for each published class.
            </p>
          </div>

          <div className="bg-white border border-[#E5E9E1] rounded-2xl p-5">
            <div className="w-10 h-10 rounded-xl bg-[#EAF1E7] text-[#47664A] flex items-center justify-center mb-4">
              <Sparkles size={19} />
            </div>
            <h3 className="font-semibold text-sm">Your Yoga Journey</h3>
            <p className="text-xs text-[#829087] mt-2">
              Bookings use the active membership or class credits on your account.
            </p>
          </div>

        </section>

      </main>
    </div>
  )
}

export default Schedule
