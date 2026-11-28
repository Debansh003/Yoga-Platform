
import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  Clock,
  BarChart2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { api } from '../../lib/api'

export default function Classes() {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-yoga-classes'],
    queryFn: async () => {
      return api.get('/api/admin/classes')
    },
  })

  const classes = data?.classes || []

  async function setClassStatus(cls) {
    if (!window.confirm(`${cls.isActive ? 'Deactivate' : 'Activate'} "${cls.title}"?`)) return
    try {
      await api.patch(`/api/admin/classes/${cls.id}/status`, { isActive: !cls.isActive })
      await refetch()
    } catch (error) {
      window.alert(error.message)
    }

  }

  async function createClass() {
    const raw = window.prompt('Enter class JSON (title, slug, description, style, level, durationMin, capacity, instructorId)')
    if (raw === null) return
    try {
      const payload = JSON.parse(raw)
      await api.post('/api/admin/classes', payload)
      await refetch()
    } catch (error) {
      window.alert(error.message)
    }
  }

  return (
    <div className="space-y-6">

      {/* Original page heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E9E2D0]/60">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
            Curriculum & Class Management
          </h1>

          <p className="text-xs sm:text-sm text-[#292D2A]/70 font-light pt-1">
            Configure recurring class series, room capacities, and scheduling rules.
          </p>
        </div>

        <button
          type="button"
          onClick={createClass}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#233D32] text-white text-xs font-semibold"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>New Class Series</span>
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="p-6 rounded-2xl bg-white border border-[#E9E2D0] text-sm text-gray-500">
          Loading yoga classes...
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
            <AlertCircle className="w-4 h-4" />
            Failed to load yoga classes
          </div>

          <p className="text-xs text-red-600 mt-2">
            {error?.message}
          </p>

          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 text-xs font-semibold text-red-700 underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Original class cards */}
      {!isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classes.map((cls) => (
            <div
              key={cls.id}
              className="p-6 rounded-3xl bg-white border border-[#E9E2D0] shadow-sm space-y-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 rounded-full bg-[#E9E2D0] text-[#233D32] font-semibold">
                    {cls.style}
                  </span>

                  <h3 className="text-lg font-serif font-bold text-[#233D32] pt-2">
                    {cls.title}
                  </h3>
                </div>

                {/* Original page always displayed Active */}
                <button type="button" onClick={() => setClassStatus(cls)} className={`flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full ${cls.isActive ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' : 'text-gray-600 bg-gray-100 border border-gray-200'}`}>
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{cls.isActive ? 'Active' : 'Inactive'}</span>
                </button>
              </div>

              <div className="pt-2 flex items-center gap-6 text-xs text-[#292D2A]/70 border-t border-[#E9E2D0]/60">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#6B8F71]" />
                  <span>{cls.durationMin} mins</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <BarChart2 className="w-3.5 h-3.5 text-[#6B8F71]" />
                  <span>{cls.level}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#6B8F71]" />
                  <span>Max {cls.capacity} Yogis</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
