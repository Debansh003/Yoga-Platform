import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Radio,
  Users,
  Video,
} from 'lucide-react'
import {
  DataState,
  FilterTabs,
  Page,
  Panel,
  StatusBadge,
} from './components/InstructorUI'
import { formatDateTime, useApiData } from './components/instructorUtils'

export default function InstructorLive() {
  const { data, loading, error, reload } = useApiData('/api/instructor/sessions', {})
  const rows = Array.isArray(data) ? data : data?.sessions || []
  const [filter, setFilter] = useState('ACTIVE')

  const liveCount = rows.filter((r) => r.status === 'LIVE').length
  const scheduledCount = rows.filter((r) => r.status === 'SCHEDULED').length

  const filtered = rows.filter((row) => {
    if (filter === 'ACTIVE') return row.status === 'LIVE' || row.status === 'SCHEDULED'
    if (filter === 'ALL') return true
    return row.status === filter
  })

  return (
    <Page
      eyebrow="BROADCAST STUDIO"
      title="Live Sessions"
      description="Configure video meeting links, start live classes, and wrap up completed sessions."
      icon={Video}
      actions={
        <Link
          to="/instructor/schedule"
          className="inline-flex items-center gap-2 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated px-4 py-2.5 text-sm font-semibold text-text transition-colors"
        >
          <CalendarDays size={16} className="text-primary" />
          Schedule Session
        </Link>
      }
    >
      <Panel
        title="Classroom launcher"
        description="Open a session room to attach a meeting link or go live with booked students."
        icon={Radio}
        actions={
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ACTIVE', label: 'Live & Upcoming', count: liveCount + scheduledCount },
              { value: 'LIVE', label: 'Live Now', count: liveCount, icon: Radio },
              { value: 'SCHEDULED', label: 'Scheduled', count: scheduledCount, icon: Clock },
              { value: 'COMPLETED', label: 'Completed', icon: CheckCircle2 },
              { value: 'ALL', label: 'All', count: rows.length },
            ]}
          />
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filtered.length}
          emptyTitle="No sessions in this view"
          emptyDescription="Schedule an upcoming session to configure your meeting room."
          onRetry={reload}
        />

        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((session) => (
              <article
                key={session.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  session.status === 'LIVE'
                    ? 'border-rose/40 bg-rose-tint/20'
                    : 'border-border-hairline bg-canvas/45 hover:border-primary/40'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={session.status} />
                    {session.style && (
                      <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                        {session.style}
                      </span>
                    )}
                  </div>

                  <h3 className="font-heading text-lg font-semibold text-text">{session.title}</h3>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={13} className="text-primary" />
                      {formatDateTime(session.startsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users size={13} className="text-primary" />
                      {session.bookedCount || 0} / {session.capacity || 0} booked
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border-hairline">
                  <Link
                    to={`/instructor/live/${session.id}`}
                    className="inline-flex items-center gap-1.5 rounded-[14px] bg-primary hover:bg-primary-hover px-4 py-2 text-xs font-semibold text-on-primary transition-colors"
                  >
                    <Video size={14} />
                    {session.status === 'LIVE' ? 'Rejoin Live Room' : 'Open Room Console'}
                    <ArrowUpRight size={14} />
                  </Link>
                  <Link
                    to={`/instructor/attendance/${session.id}`}
                    className="inline-flex items-center gap-1.5 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated px-3.5 py-2 text-xs font-semibold text-text transition-colors"
                  >
                    <ClipboardCheck size={14} className="text-primary" />
                    Roster
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </Page>
  )
}
