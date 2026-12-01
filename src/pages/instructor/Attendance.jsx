import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Save,
  Search,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  DataState,
  Field,
  FilterTabs,
  Metric,
  Notice,
  Page,
  Panel,
  SelectField,
  StatusBadge,
} from './components/InstructorUI'
import {
  formatDateTime,
  useApiAction,
  useApiData,
} from './components/instructorUtils'

const STATUS_CHOICES = [
  { value: 'ATTENDED', label: 'Present', icon: CheckCircle2 },
  { value: 'LATE', label: 'Late', icon: Clock },
  { value: 'MISSED', label: 'Absent', icon: XCircle },
  { value: 'EXCUSED', label: 'Excused', icon: ShieldAlert },
]

const REASON_PRESETS = [
  'Verified live presence on call',
  'Joined after warm-up',
  'Notified instructor prior to session',
]

export default function InstructorAttendance() {
  const { sessionId: routeSessionId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const sessionsData = useApiData('/api/instructor/sessions', {})
  const [selectedSession, setSelectedSession] = useState(routeSessionId || '')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const activeSessionId = routeSessionId || selectedSession
  const rosterPath = activeSessionId ? `/api/instructor/sessions/${activeSessionId}/attendance` : null
  const rosterData = useApiData(rosterPath, {})
  const action = useApiAction()

  const sessions = sessionsData.data?.sessions || []
  const roster = rosterData.data?.roster || []

  const presentCount = roster.filter((r) => r.attendanceStatus === 'ATTENDED').length
  const lateCount = roster.filter((r) => r.attendanceStatus === 'LATE').length
  const absentCount = roster.filter((r) => r.attendanceStatus === 'MISSED').length

  const filteredRoster = roster.filter((row) => {
    const matchesSearch = (row.name || '').toLowerCase().includes(searchQuery.trim().toLowerCase())
    const matchesStatus = statusFilter === 'ALL' || row.attendanceStatus === statusFilter
    return matchesSearch && matchesStatus
  })

  function selectSession(event) {
    const id = event.target.value
    setSelectedSession(id)
    navigate(id ? `/instructor/attendance/${id}` : '/instructor/attendance', { replace: true })
  }

  async function updateAttendance(row, status, reason) {
    if (!reason || reason.trim().length < 4) {
      action.setError('A justification reason (min 4 characters) is required.')
      return false
    }
    const result = await action.run(
      `/api/instructor/sessions/${activeSessionId}/attendance`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          attendanceId: row.attendanceId || undefined,
          bookingId: row.bookingId,
          newStatus: status,
          overrideNote: reason.trim(),
        }),
      },
      `Updated ${row.name || 'student'} to ${status}.`,
    )
    if (result) {
      toast.success('Attendance updated', `${row.name || 'Student'} marked ${status}.`)
      rosterData.reload()
      return true
    }
    return false
  }

  return (
    <Page
      eyebrow="ROSTER & PRESENCE"
      title="Session Attendance"
      description="Select a scheduled session, review accommodations, and log student attendance."
      icon={ClipboardCheck}
    >
      <Panel title="Choose a session" icon={Clock}>
        <DataState
          loading={sessionsData.loading}
          error={sessionsData.error}
          empty={!sessions.length}
          emptyTitle="No sessions available"
          emptyDescription="Schedule a class session first to manage student attendance rosters."
          onRetry={sessionsData.reload}
        />
        {!sessionsData.loading && !sessionsData.error && sessions.length > 0 && (
          <SelectField label="Scheduled session" value={activeSessionId} onChange={selectSession}>
            <option value="">Select a session to open its roster…</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.title} — {formatDateTime(session.startsAt)} ({session.status})
              </option>
            ))}
          </SelectField>
        )}
      </Panel>

      {activeSessionId && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="Enrolled students" value={rosterData.loading ? '…' : roster.length} icon={Users} tone="sage" />
            <Metric label="Present / Late" value={rosterData.loading ? '…' : presentCount + lateCount} icon={CheckCircle2} tone="teal" />
            <Metric label="Marked absent" value={rosterData.loading ? '…' : absentCount} icon={XCircle} tone="rose" />
          </div>

          <Panel
            title="Session attendance roster"
            description={
              rosterData.data?.session
                ? `${rosterData.data.session.title} · ${formatDateTime(rosterData.data.session.startsAt)}`
                : undefined
            }
            icon={ClipboardCheck}
            actions={
              <div className="flex flex-wrap items-center gap-2.5">
                <FilterTabs
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'ALL', label: 'All', count: roster.length },
                    { value: 'ATTENDED', label: 'Present', count: presentCount },
                    { value: 'LATE', label: 'Late', count: lateCount },
                    { value: 'MISSED', label: 'Absent', count: absentCount },
                  ]}
                />
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
                  <input
                    aria-label="Search roster"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter student…"
                    className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
                  />
                </div>
              </div>
            }
          >
            <Notice>{action.error}</Notice>
            <Notice type="success">{action.success}</Notice>

            <DataState
              loading={rosterData.loading}
              error={rosterData.error}
              empty={!filteredRoster.length}
              emptyTitle="No booked students in this view"
              emptyDescription="Students who book this session will appear here."
              onRetry={rosterData.reload}
            />

            {!rosterData.loading && !rosterData.error && filteredRoster.length > 0 && (
              <div className="space-y-3">
                {filteredRoster.map((row) => (
                  <AttendanceRowCard
                    key={row.bookingId}
                    row={row}
                    saving={action.loading}
                    onUpdate={updateAttendance}
                  />
                ))}
              </div>
            )}
          </Panel>
        </>
      )}
    </Page>
  )
}

function AttendanceRowCard({ row, saving, onUpdate }) {
  const [status, setStatus] = useState(
    row.attendanceStatus === 'SCHEDULED' ? 'ATTENDED' : row.attendanceStatus || 'ATTENDED',
  )
  const [reason, setReason] = useState(row.overrideNote || '')

  async function handleSave() {
    const ok = await onUpdate(row, status, reason)
    if (ok && !reason) setReason('')
  }

  return (
    <div className="rounded-2xl border border-border-hairline bg-canvas/45 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary-tint text-primary font-bold text-xs flex items-center justify-center shrink-0">
            {row.name?.[0]?.toUpperCase() || 'S'}
          </div>
          <div>
            <p className="text-sm font-semibold text-text">{row.name || 'Student'}</p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <StatusBadge status={row.attendanceStatus} />
              {row.hasPracticeAccommodations && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-tint px-2 py-0.5 text-[10px] font-semibold text-amber">
                  <AlertTriangle size={11} />
                  Practice accommodations noted
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Segmented status selector */}
        <div className="flex flex-wrap gap-1.5">
          {STATUS_CHOICES.map((choice) => {
            const Icon = choice.icon
            const selected = status === choice.value
            return (
              <button
                key={choice.value}
                type="button"
                onClick={() => setStatus(choice.value)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  selected
                    ? 'border-primary bg-primary text-on-primary shadow-2xs'
                    : 'border-border-subtle bg-surface text-muted hover:text-text'
                }`}
              >
                <Icon size={13} />
                {choice.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end pt-2 border-t border-border-hairline">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="rounded-full border border-border-hairline bg-surface px-2.5 py-0.5 text-[11px] text-muted hover:text-text cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
          <Field
            label="Audit reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Required justification reason (min 4 chars)"
          />
        </div>
        <Button type="button" onClick={handleSave} loading={saving}>
          <Save size={15} /> Save Status
        </Button>
      </div>
    </div>
  )
}
