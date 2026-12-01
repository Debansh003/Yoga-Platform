import { useState } from 'react'
import { Clapperboard, Clock, ExternalLink, Play, Search } from 'lucide-react'
import {
  DataState,
  Page,
  Panel,
  StatusBadge,
} from './components/InstructorUI'
import { formatDateTime, useApiData } from './components/instructorUtils'

export default function InstructorRecordings() {
  const { data, loading, error, reload } = useApiData('/api/instructor/recordings', {})
  const rows = Array.isArray(data) ? data : data?.recordings || []
  const [query, setQuery] = useState('')

  const filtered = rows.filter((item) =>
    `${item.title || ''} ${item.className || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )

  return (
    <Page
      eyebrow="MEDIA ARCHIVE"
      title="Class Recordings"
      description="Review recorded replays and processing status from your completed live classes."
      icon={Clapperboard}
    >
      <Panel
        title="Recorded sessions"
        description="Processed class recordings appear here automatically when enabled for a session."
        icon={Play}
        actions={
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
            <input
              aria-label="Search recordings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search recordings…"
              className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
            />
          </div>
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filtered.length}
          emptyTitle="No recordings available"
          emptyDescription="Completed sessions with cloud recordings enabled will be listed here."
          onRetry={reload}
        />

        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((rec) => (
              <article
                key={rec.id}
                className="rounded-2xl border border-border-hairline bg-canvas/45 p-5 flex items-center justify-between gap-4 hover:border-primary/40 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-primary-tint text-primary flex items-center justify-center shrink-0">
                    <Play size={19} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-semibold text-text truncate">
                        {rec.title || rec.className}
                      </h3>
                      {rec.status && <StatusBadge status={rec.status} />}
                    </div>
                    <p className="text-xs text-muted flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {formatDateTime(rec.startsAt || rec.createdAt)}
                      </span>
                      {rec.durationSec ? (
                        <span>{Math.round(rec.durationSec / 60)} min</span>
                      ) : null}
                    </p>
                  </div>
                </div>

                {rec.url ? (
                  <a
                    href={rec.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-[14px] bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover shrink-0"
                  >
                    Watch <ExternalLink size={13} />
                  </a>
                ) : (
                  <span className="rounded-xl bg-elevated px-3 py-1.5 text-xs font-medium text-muted shrink-0">
                    No playback URL
                  </span>
                )}
              </article>
            ))}
          </div>
        )}
      </Panel>
    </Page>
  )
}
