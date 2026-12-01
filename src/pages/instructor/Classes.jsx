import { useState } from 'react'
import {
  Archive,
  BookOpen,
  Clock,
  Layers,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import {
  Button,
  ConfirmDialog,
  DataState,
  Field,
  FilterTabs,
  Metric,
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

const STYLES = ['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK']
const LEVELS = ['ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']

export default function InstructorClasses() {
  const { data, loading, error, reload } = useApiData('/api/instructor/classes', {})
  const rows = Array.isArray(data) ? data : data?.classes || []
  const action = useApiAction()

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [form, setForm] = useState({
    title: '',
    description: '',
    style: 'HATHA',
    level: 'ALL_LEVELS',
    durationMin: 60,
    capacity: 30,
  })

  const activeCount = rows.filter((item) => item.isActive).length
  const archivedCount = rows.filter((item) => !item.isActive).length
  const filteredRows = rows.filter((item) => {
    const matchesStatus =
      statusFilter === 'ALL'
        ? true
        : statusFilter === 'ACTIVE'
          ? Boolean(item.isActive)
          : !item.isActive
    const haystack = `${item.title || ''} ${item.style || ''} ${item.level || ''}`.toLowerCase()
    const matchesSearch = haystack.includes(searchQuery.trim().toLowerCase())
    return matchesStatus && matchesSearch
  })

  async function createClass(event) {
    event.preventDefault()
    const result = await action.run(
      '/api/instructor/classes',
      {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          durationMin: Number(form.durationMin),
          capacity: Number(form.capacity),
        }),
      },
      'Class series created.',
    )
    if (result) {
      setForm({
        title: '',
        description: '',
        style: 'HATHA',
        level: 'ALL_LEVELS',
        durationMin: 60,
        capacity: 30,
      })
      setShowCreateForm(false)
      reload()
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return
    const result = await action.run(
      `/api/instructor/classes/${archiveTarget.id}`,
      { method: 'DELETE' },
      'Class archived.',
    )
    setArchiveTarget(null)
    if (result) reload()
  }

  return (
    <Page
      eyebrow="CURRICULUM"
      title="My Classes"
      description="Create, organize, and manage the class series you teach across ZenFlow."
      icon={BookOpen}
      actions={
        <Button onClick={() => setShowCreateForm((prev) => !prev)}>
          {showCreateForm ? <X size={16} /> : <Plus size={16} />}
          {showCreateForm ? 'Close Form' : 'New Class Series'}
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Total class series" value={loading ? '…' : rows.length} icon={Layers} tone="sage" />
        <Metric label="Active classes" value={loading ? '…' : activeCount} icon={Sparkles} tone="teal" />
        <Metric label="Archived classes" value={loading ? '…' : archivedCount} icon={Archive} tone="amber" />
      </div>

      {showCreateForm && (
        <Panel
          title="Create a new class series"
          description="Define the yoga style, experience level, duration, and student capacity."
          icon={Plus}
        >
          <form onSubmit={createClass} className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Class title"
              required
              minLength={3}
              placeholder="e.g. Morning Mindful Vinyasa"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <SelectField
              label="Yoga style"
              value={form.style}
              onChange={(e) => setForm({ ...form, style: e.target.value })}
            >
              {STYLES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </SelectField>
            <div className="sm:col-span-2">
              <TextAreaField
                label="Description"
                required
                minLength={10}
                rows={3}
                placeholder="Describe the focus, pacing, and ideal practitioners (min 10 characters)…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <SelectField
              label="Level"
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
            >
              {LEVELS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </SelectField>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Duration (min)"
                type="number"
                min="15"
                max="180"
                value={form.durationMin}
                onChange={(e) => setForm({ ...form, durationMin: e.target.value })}
              />
              <Field
                label="Max capacity"
                type="number"
                min="1"
                max="500"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowCreateForm(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={action.loading}>
                <Plus size={16} /> Create Class
              </Button>
            </div>
          </form>
        </Panel>
      )}

      <Notice>{action.error}</Notice>
      <Notice type="success">{action.success}</Notice>

      <Panel
        title="Your class catalog"
        description="Filter by status or search across class titles and styles."
        icon={BookOpen}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FilterTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All', count: rows.length },
                { value: 'ACTIVE', label: 'Active', count: activeCount },
                { value: 'ARCHIVED', label: 'Archived', count: archivedCount },
              ]}
            />
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
              <input
                aria-label="Search classes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search classes…"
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
          emptyTitle="No matching classes"
          emptyDescription="Create your first class series or adjust the filter above."
          emptyAction={
            !rows.length ? (
              <Button onClick={() => setShowCreateForm(true)}>
                <Plus size={15} /> Create Class Series
              </Button>
            ) : null
          }
          onRetry={reload}
        />

        {!loading && !error && filteredRows.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredRows.map((cls) => (
              <article
                key={cls.id}
                className="rounded-2xl border border-border-hairline bg-canvas/45 p-5 flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                        {cls.style}
                      </span>
                      <span className="rounded-full bg-elevated px-2.5 py-0.5 text-[10px] font-semibold text-muted">
                        {cls.level}
                      </span>
                    </div>
                    <StatusBadge
                      status={cls.isActive ? 'ACTIVE' : 'ARCHIVED'}
                      label={cls.isActive ? 'Active' : 'Archived'}
                    />
                  </div>

                  <h3 className="font-heading text-lg font-semibold text-text">{cls.title}</h3>
                  {cls.description && (
                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                      {cls.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-border-hairline flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} className="text-primary" />
                      {cls.durationMin} min
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users size={14} className="text-primary" />
                      Max {cls.capacity}
                    </span>
                    {cls.nextSession?.startsAt && (
                      <span className="text-[11px] text-text-subtle">
                        Next: {formatDateTime(cls.nextSession.startsAt)}
                      </span>
                    )}
                  </div>

                  {cls.isActive && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => setArchiveTarget(cls)}
                    >
                      <Archive size={13} />
                      Archive
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
        title="Archive class series?"
        description={`"${archiveTarget?.title || 'This class'}" will no longer appear for new student bookings. Existing scheduled sessions remain unaffected.`}
        confirmLabel="Archive Class"
        loading={action.loading}
      />
    </Page>
  )
}
