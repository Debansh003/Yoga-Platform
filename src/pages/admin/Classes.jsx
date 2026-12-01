import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart2,
  BookOpen,
  Calendar,
  Clock,
  Layers,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  ConfirmDialog,
  Field,
  FilterTabs,
  LoadState,
  Metric,
  Notice,
  Page,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
} from './components/AdminUI'
import { slugifyText } from './components/adminUtils'

const STYLES = ['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK']
const LEVELS = ['ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']
const LOCALES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'pa', label: 'Punjabi' },
]

export default function Classes() {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [notice, setNotice] = useState(null)
  const [toggleTarget, setToggleTarget] = useState(null)
  const [toggling, setToggling] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    style: 'HATHA',
    level: 'ALL_LEVELS',
    language: 'en',
    durationMin: 60,
    capacity: 25,
    instructorId: '',
  })

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-yoga-classes'],
    queryFn: () => api.get('/api/admin/classes'),
  })

  const instructorsQuery = useQuery({
    queryKey: ['admin-approved-instructors-select'],
    enabled: createOpen,
    queryFn: () => api.get('/api/admin/instructor-applications?status=APPROVED'),
  })

  const classes = data?.classes || []
  const approvedInstructors = instructorsQuery.data?.applications || []

  const activeCount = classes.filter((c) => c.isActive).length
  const inactiveCount = classes.filter((c) => !c.isActive).length

  const filteredClasses = classes.filter((cls) => {
    const matchesStatus =
      statusFilter === 'ALL' ? true : statusFilter === 'ACTIVE' ? cls.isActive : !cls.isActive
    const haystack = `${cls.title || ''} ${cls.style || ''} ${cls.level || ''} ${cls.instructor?.user?.name || ''}`.toLowerCase()
    return matchesStatus && haystack.includes(searchQuery.trim().toLowerCase())
  })

  async function confirmStatusToggle() {
    if (!toggleTarget) return
    try {
      setToggling(true)
      setNotice(null)
      await api.patch(`/api/admin/classes/${toggleTarget.id}/status`, {
        isActive: !toggleTarget.isActive,
      })
      toast.success(
        toggleTarget.isActive ? 'Class deactivated' : 'Class activated',
        toggleTarget.title,
      )
      setToggleTarget(null)
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
      setToggleTarget(null)
    } finally {
      setToggling(false)
    }
  }

  async function handleCreateSubmit(event) {
    event.preventDefault()
    try {
      setCreating(true)
      setNotice(null)
      await api.post('/api/admin/classes', {
        title: form.title.trim(),
        slug: form.slug.trim().toLowerCase(),
        description: form.description.trim(),
        style: form.style,
        level: form.level,
        language: form.language,
        durationMin: Number(form.durationMin),
        capacity: Number(form.capacity),
        instructorId: form.instructorId,
      })
      toast.success('Class created', `${form.title.trim()} added to curriculum.`)
      setCreateOpen(false)
      setSlugTouched(false)
      setForm({
        title: '',
        slug: '',
        description: '',
        style: 'HATHA',
        level: 'ALL_LEVELS',
        language: 'en',
        durationMin: 60,
        capacity: 25,
        instructorId: '',
      })
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to create class.' })
    } finally {
      setCreating(false)
    }
  }

  return (
    <Page
      eyebrow="STUDIO CURRICULUM"
      title="Curriculum & Class Management"
      description="Create recurring yoga class series, assign approved instructors, and toggle studio visibility."
      icon={BookOpen}
      actions={
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          New Class Series
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Total class series" value={isLoading ? '…' : classes.length} icon={Layers} tone="sage" />
        <Metric label="Active series" value={isLoading ? '…' : activeCount} icon={Sparkles} tone="teal" />
        <Metric label="Inactive series" value={isLoading ? '…' : inactiveCount} icon={Clock} tone="amber" />
      </div>

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <Panel
        title="Class catalog"
        description="Click any status pill to activate or deactivate a class series."
        icon={BookOpen}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <FilterTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All', count: classes.length },
                { value: 'ACTIVE', label: 'Active', count: activeCount },
                { value: 'INACTIVE', label: 'Inactive', count: inactiveCount },
              ]}
            />
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
              <input
                aria-label="Search classes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or instructor…"
                className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
              />
            </div>
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && filteredClasses.length === 0}
          emptyText="No class series match the selected filter."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && filteredClasses.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredClasses.map((cls) => (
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
                    <button
                      type="button"
                      onClick={() => setToggleTarget(cls)}
                      title="Toggle class active status"
                      className="cursor-pointer"
                    >
                      <StatusBadge
                        status={cls.isActive ? 'ACTIVE' : 'INACTIVE'}
                        label={cls.isActive ? 'Active' : 'Inactive'}
                      />
                    </button>
                  </div>

                  <h3 className="font-heading text-lg font-semibold text-text">{cls.title}</h3>
                  {cls.instructor?.user?.name && (
                    <p className="text-xs text-muted inline-flex items-center gap-1.5">
                      <Users size={13} className="text-primary" />
                      Instructor: <strong className="text-text">{cls.instructor.user.name}</strong>
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-border-hairline flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} className="text-primary" />
                      {cls.durationMin} mins
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart2 size={14} className="text-primary" />
                      Max {cls.capacity}
                    </span>
                    {cls._count?.sessions !== undefined && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar size={14} className="text-primary" />
                        {cls._count.sessions} sessions
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmStatusToggle}
        title={toggleTarget?.isActive ? 'Deactivate class series?' : 'Activate class series?'}
        description={`${toggleTarget?.isActive ? 'Hide' : 'Publish'} "${toggleTarget?.title}" in the studio curriculum catalog.`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Class Series"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Class title"
              required
              maxLength={150}
              placeholder="e.g. Gentle Morning Flow"
              value={form.title}
              onChange={(e) => {
                const title = e.target.value
                setForm((prev) => ({
                  ...prev,
                  title,
                  slug: slugTouched ? prev.slug : slugifyText(title),
                }))
              }}
            />
            <Field
              label="URL slug"
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              placeholder="gentle-morning-flow"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true)
                setForm((prev) => ({ ...prev, slug: e.target.value }))
              }}
            />
          </div>

          <SelectField
            label="Approved instructor"
            required
            value={form.instructorId}
            onChange={(e) => setForm((prev) => ({ ...prev, instructorId: e.target.value }))}
          >
            <option value="">Select an approved instructor…</option>
            {approvedInstructors.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.user?.name} ({inst.user?.email})
              </option>
            ))}
          </SelectField>

          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              label="Style"
              value={form.style}
              onChange={(e) => setForm((prev) => ({ ...prev, style: e.target.value }))}
            >
              {STYLES.map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Level"
              value={form.level}
              onChange={(e) => setForm((prev) => ({ ...prev, level: e.target.value }))}
            >
              {LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Language"
              value={form.language}
              onChange={(e) => setForm((prev) => ({ ...prev, language: e.target.value }))}
            >
              {LOCALES.map((loc) => (
                <option key={loc.value} value={loc.value}>
                  {loc.label}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Duration (minutes)"
              type="number"
              min="5"
              max="360"
              required
              value={form.durationMin}
              onChange={(e) => setForm((prev) => ({ ...prev, durationMin: e.target.value }))}
            />
            <Field
              label="Capacity"
              type="number"
              min="1"
              max="500"
              required
              value={form.capacity}
              onChange={(e) => setForm((prev) => ({ ...prev, capacity: e.target.value }))}
            />
          </div>

          <TextAreaField
            label="Description"
            required
            rows={3}
            placeholder="Describe the focus, pacing, and props helpful for students…"
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Class Series
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
