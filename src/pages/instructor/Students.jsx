import { useState } from 'react'
import {
  Award,
  CheckCircle2,
  MessageSquarePlus,
  Search,
  Sparkles,
  StickyNote,
  Users,
} from 'lucide-react'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  DataState,
  FilterTabs,
  Metric,
  Notice,
  Page,
  Panel,
  TextAreaField,
} from './components/InstructorUI'
import {
  formatDateTime,
  useApiAction,
  useApiData,
} from './components/instructorUtils'

export default function InstructorStudents() {
  const { data, loading, error, reload } = useApiData('/api/instructor/students', {})
  const toast = useToast()

  const rows = Array.isArray(data) ? data : data?.students || []
  const [query, setQuery] = useState('')
  const [levelFilter, setLevelFilter] = useState('ALL')
  const [activeStudent, setActiveStudent] = useState(null)

  const levels = ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']
  const filtered = rows.filter((student) => {
    const matchesLevel =
      levelFilter === 'ALL' || String(student.level || 'BEGINNER').toUpperCase() === levelFilter
    const matchesQuery = `${student.name || ''} ${student.level || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
    return matchesLevel && matchesQuery
  })

  const activeAttendees = rows.filter((s) => (s.attendanceCount || 0) > 0).length
  const totalAttendances = rows.reduce((sum, s) => sum + (s.attendanceCount || 0), 0)

  return (
    <Page
      eyebrow="PRACTITIONERS"
      title="My Students"
      description="View students attending your sessions and keep private teaching notes for their progress."
      icon={Users}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Total students" value={loading ? '…' : rows.length} icon={Users} tone="sage" />
        <Metric label="Active practitioners" value={loading ? '…' : activeAttendees} icon={CheckCircle2} tone="teal" />
        <Metric label="Recorded attendances" value={loading ? '…' : totalAttendances} icon={Award} tone="amber" />
      </div>

      <Panel
        title="Student directory"
        description="Search by name or filter by experience level."
        icon={Users}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FilterTabs
              value={levelFilter}
              onChange={setLevelFilter}
              options={levels.map((lvl) => ({
                value: lvl,
                label: lvl === 'ALL' ? 'All Levels' : lvl,
              }))}
            />
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
              <input
                aria-label="Search students"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students…"
                className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
              />
            </div>
          </div>
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filtered.length}
          emptyTitle="No matching students"
          emptyDescription="Students who book or attend your classes will appear here."
          onRetry={reload}
        />

        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((student) => {
              const initial = student.name?.[0]?.toUpperCase() || 'S'
              return (
                <article
                  key={student.id}
                  className="rounded-2xl border border-border-hairline bg-canvas/45 p-4 flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-primary-tint text-primary font-bold text-sm flex items-center justify-center overflow-hidden shrink-0">
                        {student.image ? (
                          <img src={student.image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          initial
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-text truncate">
                          {student.name || 'Student'}
                        </p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-[10px] font-semibold text-muted mt-0.5">
                          <Sparkles size={10} className="text-primary" />
                          {student.level || 'BEGINNER'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-border-hairline text-xs text-muted">
                    <div>
                      <p className="font-semibold text-text">
                        {student.attendanceCount ?? 0} attended
                      </p>
                      <p className="text-[11px] text-text-subtle mt-0.5">
                        Last: {student.lastAttendedAt ? formatDateTime(student.lastAttendedAt) : 'Not yet'}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="tint"
                      size="sm"
                      onClick={() => setActiveStudent(student)}
                    >
                      <StickyNote size={13} />
                      Notes
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </Panel>

      {activeStudent && (
        <StudentNotesModal
          student={activeStudent}
          onClose={() => setActiveStudent(null)}
          onSaved={() => toast.success('Note saved', `Added teaching note for ${activeStudent.name}.`)}
        />
      )}
    </Page>
  )
}

function StudentNotesModal({ student, onClose, onSaved }) {
  const { data, loading, error, reload } = useApiData(
    `/api/instructor/students/${student.id}/notes`,
    {},
  )
  const action = useApiAction()
  const [content, setContent] = useState('')
  const notes = Array.isArray(data?.notes) ? data.notes : []

  async function addNote(event) {
    event.preventDefault()
    if (content.trim().length < 2) {
      action.setError('Note must be at least 2 characters.')
      return
    }
    const result = await action.run(
      `/api/instructor/students/${student.id}/notes`,
      {
        method: 'POST',
        body: JSON.stringify({ content: content.trim() }),
      },
      'Note added.',
    )
    if (result) {
      setContent('')
      reload()
      onSaved?.()
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={`Teaching Notes · ${student.name || 'Student'}`}>
      <div className="space-y-4">
        <form onSubmit={addNote} className="space-y-3">
          <TextAreaField
            label="Add private teaching note"
            rows={3}
            required
            minLength={2}
            placeholder="Alignment cues, prop preferences, or progress milestones…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <Notice>{action.error}</Notice>
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={action.loading}>
              <MessageSquarePlus size={14} /> Save Note
            </Button>
          </div>
        </form>

        <div className="border-t border-border-hairline pt-3 space-y-2 max-h-60 overflow-y-auto">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Saved notes ({notes.length})
          </p>
          <DataState
            loading={loading}
            error={error}
            empty={!notes.length}
            emptyTitle="No notes yet"
            emptyDescription="Add your first private teaching cue for this student above."
            onRetry={reload}
          />
          {!loading && !error && notes.length > 0 && (
            <ul className="space-y-2">
              {notes.map((note) => (
                <li
                  key={note.id}
                  className="rounded-xl border border-border-hairline bg-canvas p-3 text-xs space-y-1"
                >
                  <p className="text-text leading-relaxed">{note.content}</p>
                  <p className="text-[10px] text-text-subtle">{formatDateTime(note.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
