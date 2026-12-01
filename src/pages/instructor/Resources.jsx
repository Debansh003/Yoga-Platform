import { useState } from 'react'
import { ExternalLink, FileText, FolderOpen, Link2, Music, Search } from 'lucide-react'
import {
  DataState,
  Page,
  Panel,
} from './components/InstructorUI'
import { formatDateTime, useApiData } from './components/instructorUtils'

function resourceIcon(type) {
  const key = String(type || '').toLowerCase()
  if (key === 'audio' || key === 'playlist') return Music
  if (key === 'link') return Link2
  return FileText
}

export default function InstructorResources() {
  const { data, loading, error, reload } = useApiData('/api/instructor/resources', {})
  const rows = Array.isArray(data) ? data : data?.resources || []
  const [query, setQuery] = useState('')

  const filtered = rows.filter((item) =>
    `${item.title || ''} ${item.className || ''} ${item.type || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )

  return (
    <Page
      eyebrow="TEACHING MATERIALS"
      title="Teaching Resources"
      description="Quick access to PDFs, playlists, and reference materials linked to your classes."
      icon={FolderOpen}
    >
      <Panel
        title="Studio resource library"
        description="Search shared resources by title, class, or file format."
        icon={FolderOpen}
        actions={
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
            <input
              aria-label="Search resources"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search resources…"
              className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
            />
          </div>
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filtered.length}
          emptyTitle="No resources yet"
          emptyDescription="Class PDFs, audio guides, and playlists attached to your classes will appear here."
          onRetry={reload}
        />

        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((resource) => {
              const Icon = resourceIcon(resource.type)
              return (
                <article
                  key={resource.id}
                  className="rounded-2xl border border-border-hairline bg-canvas/45 p-5 flex items-center justify-between gap-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-teal-tint text-teal flex items-center justify-center shrink-0">
                      <Icon size={19} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-semibold text-text truncate">
                          {resource.title}
                        </h3>
                        <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                          {resource.type || 'Resource'}
                        </span>
                      </div>
                      <p className="text-xs text-muted truncate">
                        {resource.className ? `${resource.className} · ` : ''}
                        Updated {formatDateTime(resource.updatedAt)}
                      </p>
                    </div>
                  </div>

                  {resource.url ? (
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-[14px] bg-primary-tint px-3.5 py-2 text-xs font-semibold text-primary hover:opacity-90 shrink-0"
                    >
                      Open <ExternalLink size={13} />
                    </a>
                  ) : (
                    <span className="text-xs text-text-subtle shrink-0">—</span>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </Panel>
    </Page>
  )
}
