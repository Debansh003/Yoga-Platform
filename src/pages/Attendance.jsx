
import { useState } from 'react'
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

const ranges = ['7 Days', '30 Days', '3 Months', 'Year']

function Attendance() {
  const [range, setRange] = useState('30 Days')
  const [goal, setGoal] = useState(4)
  const [editingGoal, setEditingGoal] = useState(false)

  // Real attendance records will come from the backend.
  const records = []

  function exportCSV() {
    if (!records.length) {
      alert('No attendance records available to export.')
      return
    }

    const headers = ['Date', 'Class', 'Instructor', 'Style', 'Minutes', 'Status']
    const rows = records.map((record) =>
      [
        record.date,
        record.classTitle,
        record.instructorName,
        record.style,
        record.minutes,
        record.status,
      ].join(',')
    )

    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'zenflow-attendance.csv'
    link.click()

    URL.revokeObjectURL(url)
  }

  const stats = [
    {
      label: 'Classes Attended',
      value: '—',
      unit: 'sessions',
      icon: CheckCircle2,
    },
    {
      label: 'Attendance Rate',
      value: '—',
      unit: '%',
      icon: Percent,
    },
    {
      label: 'Current Streak',
      value: '—',
      unit: 'days',
      icon: Flame,
    },
    {
      label: 'Practice Time',
      value: '—',
      unit: 'hours',
      icon: Clock,
    },
  ]

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-[#78947a]">
            YOUR PROGRESS
          </p>
          <h1 className="text-3xl font-bold text-[#354d39] mt-2">
            Attendance
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            Track your studio check-ins and practice consistency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 bg-[#edf1e9] rounded-xl">
            {ranges.map((item) => (
              <button
                key={item}
                onClick={() => setRange(item)}
                className={`px-3 py-2 text-xs rounded-lg transition ${
                  range === item
                    ? 'bg-white text-[#354d39] shadow-sm font-semibold'
                    : 'text-gray-500 hover:text-[#354d39]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <button
            onClick={exportCSV}
            className="flex items-center gap-2 border border-[#e0e7dd] bg-white rounded-xl px-4 py-3 text-sm text-[#354d39] hover:bg-[#f7f9f5]"
          >
            <Download size={16} />
            Export Logs
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon

          return (
            <div
              key={stat.label}
              className="bg-white border border-[#e6ebe3] rounded-2xl p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-500">{stat.label}</p>
                <Icon size={19} className="text-[#78947a]" />
              </div>

              <div className="flex items-baseline gap-2 mt-4">
                <span className="text-2xl font-bold text-[#354d39]">
                  {stat.value}
                </span>
                <span className="text-xs text-gray-400">{stat.unit}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Weekly goal */}
      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-[#edf3e9] p-3 rounded-xl text-[#58765b]">
              <Target size={22} />
            </div>
            <div>
              <h2 className="font-bold text-[#354d39]">Weekly Practice Goal</h2>
              <p className="text-xs text-gray-500 mt-1">
                Set how many classes you want to attend each week.
              </p>
            </div>
          </div>

          <button
            onClick={() => setEditingGoal(!editingGoal)}
            className="text-sm text-[#58765b] font-semibold"
          >
            {editingGoal ? 'Done' : 'Edit Goal'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5 mt-7">
          <div className="w-28 h-28 rounded-full border-[9px] border-[#edf3e9] flex items-center justify-center shrink-0">
            <div className="text-center">
              <p className="text-xl font-bold text-[#354d39]">—/{goal}</p>
              <p className="text-[10px] text-gray-400">classes</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-[#354d39]">
              Your weekly progress will appear here
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              Attendance data is not connected yet.
            </p>

            {editingGoal && (
              <div className="flex items-center gap-2 mt-4">
                <span className="text-xs text-gray-500">Weekly target:</span>
                {[2, 3, 4, 5, 6].map((number) => (
                  <button
                    key={number}
                    onClick={() => setGoal(number)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold ${
                      goal === number
                        ? 'bg-[#58765b] text-white'
                        : 'bg-[#edf3e9] text-[#354d39]'
                    }`}
                  >
                    {number}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Activity heatmap */}
      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <Activity className="text-[#78947a]" size={21} />
          <div>
            <h2 className="font-bold text-[#354d39]">Practice Activity</h2>
            <p className="text-xs text-gray-500 mt-1">
              Your daily practice activity across the year.
            </p>
          </div>
        </div>

        <div className="min-h-40 flex flex-col items-center justify-center text-center">
          <CalendarDays size={30} className="text-gray-300" />
          <p className="text-sm font-medium text-gray-500 mt-3">
            No activity data available
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Your practice heatmap will appear after attendance records are connected.
          </p>
        </div>
      </section>

      {/* Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
          <h2 className="font-bold text-[#354d39]">Practice Duration</h2>
          <p className="text-xs text-gray-500 mt-1">
            Weekly minutes spent practising.
          </p>
          <div className="h-44 flex items-center justify-center text-sm text-gray-400">
            No analytics available yet.
          </div>
        </section>

        <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
          <h2 className="font-bold text-[#354d39]">Class Distribution</h2>
          <p className="text-xs text-gray-500 mt-1">
            Breakdown of your preferred yoga styles.
          </p>
          <div className="h-44 flex items-center justify-center text-sm text-gray-400">
            No analytics available yet.
          </div>
        </section>
      </div>

      {/* Attendance records */}
      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-6">
        <div>
          <h2 className="font-bold text-[#354d39]">Attendance Records</h2>
          <p className="text-xs text-gray-500 mt-1">
            Your detailed class attendance history.
          </p>
        </div>

        {records.length === 0 ? (
          <div className="py-12 text-center">
            <CalendarDays size={30} className="mx-auto text-gray-300" />
            <p className="text-sm font-semibold text-gray-500 mt-3">
              No attendance records yet
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Your completed classes will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto mt-5">
            {/* Records table will render when API data is available. */}
          </div>
        )}
      </section>
    </div>
  )
}

export default Attendance
