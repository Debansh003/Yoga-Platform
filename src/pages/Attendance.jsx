import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Flame,
  Percent,
  Target,
  Download,
  CalendarDays,
  Activity,
} from 'lucide-react'
import { api } from '../lib/api'
import { loadIndependentRequests } from '../lib/loadIndependentRequests'

const ranges = ['7 Days', '30 Days', '3 Months', 'Year']
const attendedStatuses = new Set(['ATTENDED', 'LATE'])

function dateKeyInZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function addCalendarDays(dateKey, amount) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10)
}

function addCalendarMonths(dateKey, amount) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const monthStart = new Date(Date.UTC(year, month - 1 + amount, 1))
  const lastDay = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate()
  return new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth(), Math.min(day, lastDay))).toISOString().slice(0, 10)
}

function startOfDayInZone(dateKey, timeZone) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const target = Date.UTC(year, month - 1, day)
  let guess = target
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  for (let i = 0; i < 3; i += 1) {
    const values = Object.fromEntries(formatter.formatToParts(new Date(guess)).map(({ type, value }) => [type, value]))
    const localAsUtc = Date.UTC(
      Number(values.year), Number(values.month) - 1, Number(values.day),
      Number(values.hour), Number(values.minute), Number(values.second),
    )
    guess += target - localAsUtc
  }
  return new Date(guess).toISOString()
}

function getRangeBoundaries(range, timeZone) {
  const today = dateKeyInZone(new Date(), timeZone)
  const endDate = addCalendarDays(today, 1)
  let startDate
  if (range === '7 Days') startDate = addCalendarDays(today, -6)
  else if (range === '30 Days') startDate = addCalendarDays(today, -29)
  else if (range === '3 Months') startDate = addCalendarMonths(today, -3)
  else startDate = `${today.slice(0, 4)}-01-01`
  return { start: startOfDayInZone(startDate, timeZone), end: startOfDayInZone(endDate, timeZone) }
}

function getWeekStart(todayKey) {
  const [year, month, day] = todayKey.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return addCalendarDays(todayKey, -((weekday + 6) % 7))
}

function escapeCsv(value) {
  const text = value == null ? '' : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

function Attendance() {
  const [range, setRange] = useState('30 Days')
  const [goal, setGoal] = useState(4)
  const [editingGoal, setEditingGoal] = useState(false)
  const [timeZone, setTimeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata')
  const [records, setRecords] = useState([])
  const [heatmap, setHeatmap] = useState({})
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [heatmapError, setHeatmapError] = useState('')
  const inFlight = useRef(false)
  const refreshPending = useRef(false)
  const lastLifecycleRefresh = useRef(0)
  const attendanceMounted = useRef(false)
  const latestParams = useRef({ range, timeZone })
  latestParams.current = { range, timeZone }

  useEffect(() => {
    let active = true
    api.get('/api/me')
      .then((response) => {
        if (active) setTimeZone(response.user?.timezone || 'Asia/Kolkata')
      })
      .catch((requestError) => {
        if (active) {
          setProfileError(requestError.message || 'Unable to load your attendance settings.')
        }
      })
    return () => { active = false }
  }, [])

  const loadAttendance = useCallback(async () => {
    if (!timeZone) return
    if (inFlight.current) {
      refreshPending.current = true
      return
    }
    inFlight.current = true
    let shouldContinue = true
    do {
      refreshPending.current = false
      setLoading(true)
      const currentParams = latestParams.current
      const boundaries = getRangeBoundaries(currentParams.range, currentParams.timeZone)
      const query = new URLSearchParams(boundaries).toString()
      const [historyResult, heatmapResult] = await loadIndependentRequests([
        () => api.get(`/api/me/attendance?${query}`),
        () => api.get(`/api/me/attendance/heatmap?${query}`),
      ])
      if (!attendanceMounted.current) {
        inFlight.current = false
        refreshPending.current = false
        return
      }
      if (latestParams.current.range !== currentParams.range || latestParams.current.timeZone !== currentParams.timeZone) {
        refreshPending.current = true
      } else {
        if (historyResult.status === 'fulfilled') {
          if (Array.isArray(historyResult.value?.records)) {
            setRecords(historyResult.value.records)
            setHistoryError('')
          } else {
            setHistoryError('The attendance history response has an unexpected format.')
          }
        } else {
          setHistoryError(historyResult.reason?.message || 'Unable to load attendance records.')
        }

        if (heatmapResult.status === 'fulfilled') {
          const days = heatmapResult.value?.days
          if (days && typeof days === 'object' && !Array.isArray(days)) {
            setHeatmap(days)
            setHeatmapError('')
          } else {
            setHeatmapError('The attendance heatmap response has an unexpected format.')
          }
        } else {
          setHeatmapError(heatmapResult.reason?.message || 'Unable to load attendance heatmap.')
        }
      }
      setLoading(false)
      shouldContinue = refreshPending.current
    } while (shouldContinue)
    inFlight.current = false
  }, [range, timeZone])

  useEffect(() => {
    if (!timeZone) return undefined
    attendanceMounted.current = true
    let timer
    const refreshWhenVisible = () => {
      const now = Date.now()
      if (document.visibilityState === 'visible' && now - lastLifecycleRefresh.current > 1000) {
        lastLifecycleRefresh.current = now
        loadAttendance()
      }
    }
    loadAttendance()
    const scheduleNext = () => {
      timer = window.setTimeout(async () => {
        await loadAttendance()
        scheduleNext()
      }, 60_000)
    }
    scheduleNext()
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      attendanceMounted.current = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [loadAttendance, timeZone])

  const stats = useMemo(() => {
    const attended = records.filter((record) => attendedStatuses.has(record.status))
    const total = records.length
    const daySet = new Set(attended.map((record) => dateKeyInZone(new Date(record.date), timeZone)))
    const today = dateKeyInZone(new Date(), timeZone)
    let streak = 0
    let streakDay = daySet.has(today) ? today : addCalendarDays(today, -1)
    while (daySet.has(streakDay)) {
      streak += 1
      streakDay = addCalendarDays(streakDay, -1)
    }
    const totalMinutes = attended.reduce((sum, record) => {
      const minutes = Number(record.minutes)
      return sum + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0)
    }, 0)
    const styles = attended.reduce((map, record) => {
      const style = record.style || 'Other'
      map.set(style, (map.get(style) || 0) + 1)
      return map
    }, new Map())
    const weekStart = getWeekStart(today)
    const weeklyAttended = attended.filter((record) => {
      const day = dateKeyInZone(new Date(record.date), timeZone)
      return day >= weekStart && day <= today
    }).length
    return {
      attended: total ? attended.length : null,
      rate: total ? Math.round((attended.length / total) * 100) : null,
      streak: total ? streak : null,
      hours: total ? Math.floor(totalMinutes / 60) : null,
      minutesRemainder: total ? totalMinutes % 60 : null,
      weeklyAttended,
      styles: [...styles.entries()].sort((a, b) => b[1] - a[1]),
      attendedRecords: attended,
      hasHistory: total > 0,
    }
  }, [records, timeZone])

  function exportCSV() {
    if (!records.length) return
    const headers = ['Date', 'Class', 'Instructor', 'Style', 'Minutes', 'Status']
    const rows = records.map((record) => [
      dateKeyInZone(new Date(record.date), timeZone),
      record.classTitle,
      record.instructorName,
      record.style,
      record.minutes,
      record.status,
    ].map(escapeCsv).join(','))
    const blob = new Blob([[headers.map(escapeCsv).join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'zenflow-attendance.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const cards = [
    { label: 'Classes Attended', value: stats.attended == null ? '—' : stats.attended, unit: 'sessions', icon: CheckCircle2 },
    { label: 'Attendance Rate', value: stats.rate == null ? '—' : stats.rate, unit: '%', icon: Percent },
    { label: 'Current Streak', value: stats.streak == null ? '—' : stats.streak, unit: 'days', icon: Flame },
    { label: 'Practice Time', value: stats.hours == null ? '—' : `${stats.hours}h ${stats.minutesRemainder}m`, unit: '', icon: Clock },
  ]
  const heatmapEntries = Object.entries(heatmap).sort(([a], [b]) => a.localeCompare(b))
  const maxDayCount = Math.max(1, ...heatmapEntries.map(([, day]) => day.count))

  return (
    <div className="space-y-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-[#78947a]">YOUR PROGRESS</p>
          <h1 className="text-3xl font-bold text-[#354d39] mt-2">Attendance</h1>
          <p className="text-sm text-gray-500 mt-2">Track your studio check-ins and practice consistency.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 bg-[#edf1e9] rounded-xl">
            {ranges.map((item) => (
              <button key={item} onClick={() => {
                if (item !== range) {
                  setRange(item)
                  setRecords([])
                  setHeatmap({})
                  setHistoryError('')
                  setHeatmapError('')
                }
              }} className={`px-3 py-2 text-xs rounded-lg transition ${range === item ? 'bg-white text-[#354d39] shadow-sm font-semibold' : 'text-gray-500 hover:text-[#354d39]'}`}>
                {item}
              </button>
            ))}
          </div>
          <button onClick={exportCSV} disabled={!records.length || loading} className="flex items-center gap-2 border border-[#e0e7dd] bg-white rounded-xl px-4 py-3 text-sm text-[#354d39] hover:bg-[#f7f9f5] disabled:opacity-50">
            <Download size={16} />Export Logs
          </button>
        </div>
      </div>

      {(profileError || historyError || heatmapError) && <div className="space-y-2">
        {profileError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Account settings unavailable: {profileError}</p>}
        {historyError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Attendance history unavailable: {historyError}</p>}
        {heatmapError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Practice activity unavailable: {heatmapError}</p>}
      </div>}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((stat) => {
          const Icon = stat.icon
          return <div key={stat.label} className="bg-white border border-[#e6ebe3] rounded-2xl p-5">
            <div className="flex items-center justify-between"><p className="text-xs text-gray-500">{stat.label}</p><Icon size={19} className="text-[#78947a]" /></div>
            <div className="flex items-baseline gap-2 mt-4"><span className="text-2xl font-bold text-[#354d39]">{loading ? '…' : stat.value}</span><span className="text-xs text-gray-400">{stat.unit}</span></div>
          </div>
        })}
      </div>

      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3"><div className="bg-[#edf3e9] p-3 rounded-xl text-[#58765b]"><Target size={22} /></div><div><h2 className="font-bold text-[#354d39]">Weekly Practice Goal</h2><p className="text-xs text-gray-500 mt-1">Set how many classes you want to attend each week.</p></div></div>
          <button onClick={() => setEditingGoal(!editingGoal)} className="text-sm text-[#58765b] font-semibold">{editingGoal ? 'Done' : 'Edit Goal'}</button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 mt-7">
          <div className="w-28 h-28 rounded-full border-[9px] border-[#edf3e9] flex items-center justify-center shrink-0"><div className="text-center"><p className="text-xl font-bold text-[#354d39]">{loading ? '…' : `${stats.hasHistory ? stats.weeklyAttended : '—'}/${goal}`}</p><p className="text-[10px] text-gray-400">classes</p></div></div>
          <div><h3 className="font-semibold text-[#354d39]">{loading ? 'Loading weekly progress…' : stats.hasHistory ? `${stats.weeklyAttended} attended this week` : 'No attendance recorded yet'}</h3><p className="text-sm text-gray-500 mt-1">Based on recorded attendance from this week.</p>
            {editingGoal && <div className="flex items-center gap-2 mt-4"><span className="text-xs text-gray-500">Weekly target:</span>{[2, 3, 4, 5, 6].map((number) => <button key={number} onClick={() => setGoal(number)} className={`w-8 h-8 rounded-lg text-xs font-semibold ${goal === number ? 'bg-[#58765b] text-white' : 'bg-[#edf3e9] text-[#354d39]'}`}>{number}</button>)}</div>}
          </div>
        </div>
      </section>

      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
        <div className="flex items-center gap-3"><Activity className="text-[#78947a]" size={21} /><div><h2 className="font-bold text-[#354d39]">Practice Activity</h2><p className="text-xs text-gray-500 mt-1">Attendance activity for the selected period.</p></div></div>
        {loading ? <p className="py-10 text-center text-sm text-gray-400">Loading practice activity…</p> : heatmapError ? <div className="min-h-40 flex items-center justify-center text-center text-sm text-red-700">Practice activity could not be loaded.</div> : !heatmapEntries.length ? <div className="min-h-40 flex flex-col items-center justify-center text-center"><CalendarDays size={30} className="text-gray-300" /><p className="text-sm font-medium text-gray-500 mt-3">No activity data available</p><p className="text-xs text-gray-400 mt-1">Recorded attended classes will appear here.</p></div> : <div className="mt-6 flex flex-wrap gap-2">{heatmapEntries.map(([day, activity]) => <div key={day} title={`${day}: ${activity.count} class${activity.count === 1 ? '' : 'es'}, ${activity.minutes} minutes`} className="h-8 w-8 rounded-md border border-[#e6ebe3]" style={{ backgroundColor: `rgba(88, 118, 91, ${0.15 + 0.8 * activity.count / maxDayCount})` }} />)}</div>}
        {!loading && !heatmapError && heatmapEntries.length > 0 && <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-500">{heatmapEntries.map(([day, activity]) => <span key={day}>{day}: {activity.count} class{activity.count === 1 ? '' : 'es'}</span>)}</div>}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6"><h2 className="font-bold text-[#354d39]">Practice Duration</h2><p className="text-xs text-gray-500 mt-1">Recorded practice minutes for attended classes in this period.</p>
          {loading ? <div className="h-44 flex items-center justify-center text-sm text-gray-400">Loading duration…</div> : !stats.hasHistory ? <div className="h-44 flex items-center justify-center text-sm text-gray-400">No recorded attendance yet.</div> : <div className="mt-5 space-y-3">{stats.attendedRecords.filter((record) => Number(record.minutes) > 0).map((record) => <div key={record.id} className="flex justify-between text-sm text-[#526454]"><span>{record.classTitle}</span><span>{record.minutes} min</span></div>)}{stats.attendedRecords.every((record) => !(Number(record.minutes) > 0)) && <p className="py-8 text-center text-sm text-gray-400">No practice duration has been recorded.</p>}</div>}
        </section>
        <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6"><h2 className="font-bold text-[#354d39]">Class Distribution</h2><p className="text-xs text-gray-500 mt-1">Breakdown by attended class style.</p>
          {loading ? <div className="h-44 flex items-center justify-center text-sm text-gray-400">Loading class distribution…</div> : !stats.hasHistory ? <div className="h-44 flex items-center justify-center text-sm text-gray-400">No attendance to summarize yet.</div> : !stats.styles.length ? <div className="h-44 flex items-center justify-center text-sm text-gray-400">No attended classes in this period.</div> : <div className="mt-5 space-y-3">{stats.styles.map(([style, count]) => <div key={style} className="flex items-center gap-3 text-sm"><span className="w-28 text-[#526454]">{style}</span><div className="h-2 flex-1 rounded-full bg-[#edf3e9]"><div className="h-2 rounded-full bg-[#78947a]" style={{ width: `${count / stats.attendedRecords.length * 100}%` }} /></div><span className="text-gray-500">{count}</span></div>)}</div>}
        </section>
      </div>

      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
        <div><h2 className="font-bold text-[#354d39]">Attendance Records</h2><p className="text-xs text-gray-500 mt-1">Your detailed class attendance history for {range.toLowerCase()}.</p></div>
        {loading ? <p className="py-12 text-center text-sm text-gray-400">Loading attendance records…</p> : historyError ? <div role="alert" className="py-12 text-center text-sm text-red-700">Attendance records could not be loaded.</div> : !records.length ? <div className="py-12 text-center"><CalendarDays size={30} className="mx-auto text-gray-300" /><p className="text-sm font-semibold text-gray-500 mt-3">No attendance records in this period</p><p className="text-xs text-gray-400 mt-1">When an instructor records your attendance, it will appear here.</p></div> : <div className="overflow-x-auto mt-5"><table className="w-full min-w-[650px] text-left text-sm"><thead><tr className="border-b border-[#e6ebe3] text-xs text-gray-500"><th className="py-3 pr-3">Date</th><th className="py-3 pr-3">Class</th><th className="py-3 pr-3">Instructor</th><th className="py-3 pr-3">Style</th><th className="py-3 pr-3">Minutes</th><th className="py-3">Status</th></tr></thead><tbody>{records.map((record) => <tr key={record.id} className="border-b border-[#f0f3ee] last:border-0"><td className="py-3 pr-3">{dateKeyInZone(new Date(record.date), timeZone)}</td><td className="py-3 pr-3">{record.classTitle}</td><td className="py-3 pr-3">{record.instructorName}</td><td className="py-3 pr-3">{record.style}</td><td className="py-3 pr-3">{Number(record.minutes) > 0 ? record.minutes : '—'}</td><td className="py-3">{record.status}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  )
}

export default Attendance
