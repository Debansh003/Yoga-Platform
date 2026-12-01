import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Plus,
  Radio,
  Search,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react'
import Modal from '../../components/ui/Modal'
import {
  Button,
  DataState,
  Field,
  FilterTabs,
  Notice,
  Page,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
} from './components/InstructorUI'
import {
  formatDateTime,
  useApiAction,
  useApiData,
} from './components/instructorUtils'

const CANCEL_PRESETS = [
  'Instructor scheduling conflict',
  'Studio technical maintenance',
  'Personal emergency — rescheduling soon',
]

export default function InstructorSchedule() {
  const { data, loading, error, reload } = useApiData('/api/instructor/sessions', {})
  const classesData = useApiData('/api/instructor/classes', {})
  const action = useApiAction()

  const rows = (Array.isArray(data) ? data : data?.sessions || [])
    .slice()
    .sort((a, b) => new Date(a.startsAt || a.date) - new Date(b.startsAt || b.date))
  const classes = Array.isArray(classesData.data)
    ? classesData.data
    : classesData.data?.classes || []

  const [showCreate, setShowCreate] = useState(false)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [classId, setClassId] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [capacity, setCapacity] = useState(30)

  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('Instructor scheduling conflict')

  const counts = {
    ALL: rows.length,
    SCHEDULED: rows.filter((r) => r.status === 'SCHEDULED').length,
    LIVE: rows.filter((r) => r.status === 'LIVE').length,
    COMPLETED: rows.filter((r) => r.status === 'COMPLETED').length,
    CANCELLED: rows.filter((r) => r.status === 'CANCELLED').length,
  }

  const filteredRows = rows.filter((row) => {
    const matchesStatus = statusFilter === 'ALL' || row.status === statusFilter
    const matchesSearch = `${row.title || ''} ${row.style || ''}`
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase())
    return matchesStatus && matchesSearch
  })

  async function createSession(event) {
    event.preventDefault()
    if (!classId || !date) {
      action.setError('Select an active class and date.')
      return
    }
    const startsAt = new Date(`${date}T${startTime}`)
    const endsAt = new Date(`${date}T${endTime}`)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      action.setError('End time must be after start time.')
      return
    }
    const result = await action.run(
      '/api/instructor/sessions',
      {
        method: 'POST',
        body: JSON.stringify({
          classId,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          capacity: Number(capacity),
        }),
      },
      'Session scheduled successfully.',
    )
    if (result) {
      setShowCreate(false)
      reload()
    }
  }

  async function confirmCancelSession(event) {
    event.preventDefault()
    if (!cancelTarget) return
    if (!cancelReason || cancelReason.trim().length < 5) {
      action.setError('Cancellation reason must be at least 5 characters.')
      return
    }
    const result = await action.run(
      `/api/instructor/sessions/${cancelTarget.id}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      },
      'Session cancelled and booked students notified.',
    )
    if (result) {
      setCancelTarget(null)
      reload()
    }
  }

  return (
    <Page
      eyebrow="CALENDAR & SESSIONS"
      title="Teaching Schedule"
      description="Schedule new sessions, monitor enrollment capacity, and launch live classrooms."
      icon={CalendarDays}
      actions={
        <Button onClick={() => setShowCreate((prev) => !prev)}>
          {showCreate ? <X size={16} /> : <Plus size={16} />}
          {showCreate ? 'Close Form' : 'Schedule Session'}
        </Button>
      }
    >
      {showCreate && (
        <Panel
          title="Schedule a new session"
          description="Pick an active class series, date, time window, and maximum seats."
          icon={Plus}
        >
          <form onSubmit={createSession} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <SelectField
              label="Class"
              value={classId}
              onChange={(event) => {
                const selectedId = event.target.value
                setClassId(selectedId)
                const match = classes.find((item) => item.id === selectedId)
                if (match?.capacity) setCapacity(match.capacity)
              }}
            >
              <option value="">Select a class</option>
              {classes
                .filter((item) => item.isActive)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
            </SelectField>
            <Field label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <Field label="Start time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <Field label="End time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            <Field
              label="Capacity"
              type="number"
              min="1"
              max="500"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
            <div className="sm:col-span-2 lg:col-span-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={action.loading}>
                <Plus size={16} /> Publish Session
              </Button>
            </div>
          </form>
        </Panel>
      )}

      <Notice>{action.error}</Notice>
      <Notice type="success">{action.success}</Notice>

      <Panel
        title="Your sessions"
        description="Chronological list of your scheduled, live, and past classes."
        icon={Clock}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FilterTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All', count: counts.ALL },
                { value: 'SCHEDULED', label: 'Scheduled', count: counts.SCHEDULED, icon: Clock },
                { value: 'LIVE', label: 'Live', count: counts.LIVE, icon: Radio },
                { value: 'COMPLETED', label: 'Completed', count: counts.COMPLETED, icon: CheckCircle2 },
                { value: 'CANCELLED', label: 'Cancelled', count: counts.CANCELLED, icon: XCircle },
              ]}
            />
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
              <input
                aria-label="Search sessions"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sessions…"
                className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
              />
            </div>
          </div>
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filteredRows.length}
          emptyTitle="No sessions match your filter"
          emptyDescription="Schedule a new class session or switch status tabs above."
          emptyAction={
            !rows.length ? (
              <Button onClick={() => setShowCreate(true)}>
                <Plus size={15} /> Schedule Session
              </Button>
            ) : null
          }
          onRetry={reload}
        />

        {!loading && !error && filteredRows.length > 0 && (
          <div className="space-y-3">
            {filteredRows.map((row) => {
              const booked = row.bookedCount || 0
              const cap = Math.max(1, row.capacity || 1)
              const fillPct = Math.min(100, Math.round((booked / cap) * 100))

              return (
                <article
                  key={row.id}
                  className="rounded-2xl border border-border-hairline bg-canvas/45 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-primary/40 transition-colors"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={row.status} />
                      {row.style && (
                        <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                          {row.style}
                        </span>
                      )}
                      <span className="text-xs text-muted inline-flex items-center gap-1">
                        <Clock size={12} />
                        {formatDateTime(row.startsAt)}
                      </span>
                    </div>

                    <h3 className="font-heading text-base sm:text-lg font-semibold text-text truncate">
                      {row.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={13} className="text-primary" />
                        {booked} / {row.capacity} booked
                        {row.waitlistCount > 0 ? ` · ${row.waitlistCount} waitlisted` : ''}
                      </span>
                      <div className="w-32 h-1.5 rounded-full bg-elevated overflow-hidden">
                        <div className="h-1.5 rounded-full bg-primary" style={{ width: `${fillPct}%` }} />
                      </div>
                    </div>
                  </div>

                  {row.status !== 'CANCELLED' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/instructor/live/${row.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface hover:bg-elevated px-3 py-2 text-xs font-semibold text-text transition-colors"
                      >
                        <Video size={14} className="text-primary" />
                        Live Room
                      </Link>
                      <Link
                        to={`/instructor/attendance/${row.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary-tint hover:opacity-90 px-3 py-2 text-xs font-semibold text-primary transition-opacity"
                      >
                        <ClipboardCheck size={14} />
                        Attendance
                      </Link>
                      {row.status === 'SCHEDULED' && (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setCancelReason('Instructor scheduling conflict')
                            setCancelTarget(row)
                          }}
                        >
                          <XCircle size={13} />
                          Cancel
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </Panel>

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel scheduled session"
      >
        <form onSubmit={confirmCancelSession} className="space-y-4">
          <p className="text-sm text-muted">
            Cancelling <strong className="text-text">{cancelTarget?.title}</strong> will refund credits for booked students and notify them automatically.
          </p>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Quick reasons
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CANCEL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCancelReason(preset)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    cancelReason === preset
                      ? 'border-primary bg-primary-tint text-primary'
                      : 'border-border-subtle bg-canvas text-muted hover:text-text'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <TextAreaField
            label="Cancellation reason (min 5 characters)"
            required
            minLength={5}
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep Session
            </Button>
            <Button type="submit" variant="danger" loading={action.loading}>
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
