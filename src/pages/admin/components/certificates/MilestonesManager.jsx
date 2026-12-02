import { useState } from 'react'
import { Edit2, Play, Plus, Sparkles } from 'lucide-react'
import { api } from '../../../../lib/api'
import Modal from '../../../../components/ui/Modal'
import { useToast } from '../../../../components/dashboard/shared/Toast'
import {
  Button,
  Field,
  LoadState,
  Panel,
  SelectField,
  StatusBadge,
  Table,
  TextAreaField,
} from '../AdminUI'

const EMPTY_FORM = {
  key: '',
  name: '',
  description: '',
  type: 'CLASS_COUNT',
  threshold: '10',
  templateId: '',
  certificateTitle: 'Certificate of Completion',
  bodyTemplate:
    'has successfully completed {count} live yoga classes and {hours} hours of mindful practice at ZenFlow.',
  sortOrder: '0',
  isActive: true,
}

export default function MilestonesManager({ milestones, templates, loading, error, onRefresh }) {
  const toast = useToast()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [backfillTarget, setBackfillTarget] = useState(null)
  const [backfillResult, setBackfillResult] = useState(null)
  const [backfilling, setBackfilling] = useState(false)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  function openEdit(item) {
    setEditing(item)
    setForm({
      key: item.key,
      name: item.name,
      description: item.description || '',
      type: item.type,
      threshold: String(item.threshold),
      templateId: item.templateId || '',
      certificateTitle: item.certificateTitle || 'Certificate of Completion',
      bodyTemplate: item.bodyTemplate || EMPTY_FORM.bodyTemplate,
      sortOrder: String(item.sortOrder ?? 0),
      isActive: Boolean(item.isActive),
    })
    setModalOpen(true)
  }

  async function handleSave(event) {
    event.preventDefault()
    try {
      setSaving(true)
      const payload = {
        ...(!editing ? { key: form.key.trim() } : {}),
        name: form.name.trim(),
        description: form.description.trim() || null,
        type: form.type,
        threshold: Number(form.threshold),
        templateId: form.templateId || null,
        certificateTitle: form.certificateTitle.trim(),
        bodyTemplate: form.bodyTemplate.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      }
      if (editing) {
        await api.patch(`/api/admin/milestones/${editing.id}`, payload)
        toast.success('Milestone updated', payload.name)
      } else {
        await api.post('/api/admin/milestones', payload)
        toast.success('Milestone created', payload.name)
      }
      setModalOpen(false)
      onRefresh?.()
    } catch (err) {
      toast.error('Unable to save milestone', err.message)
    } finally {
      setSaving(false)
    }
  }

  async function runBackfill(milestone, dryRun) {
    try {
      setBackfilling(true)
      const res = await api.post(`/api/admin/milestones/${milestone.id}/backfill`, { dryRun })
      setBackfillResult(res)
      if (!dryRun) {
        toast.success('Backfill completed', `${res.issuedCount} certificate(s) issued`)
        onRefresh?.()
      }
    } catch (err) {
      toast.error('Backfill failed', err.message)
    } finally {
      setBackfilling(false)
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Milestone',
      render: (r) => (
        <div>
          <p className="font-semibold text-text">{r.name}</p>
          <p className="text-xs font-mono text-muted">{r.key}</p>
        </div>
      ),
    },
    {
      key: 'rule',
      label: 'Rule',
      render: (r) => (
        <span className="text-xs font-medium text-text">
          {r.type} ≥ {r.threshold}
        </span>
      ),
    },
    {
      key: 'template',
      label: 'Template',
      render: (r) => <span className="text-xs text-muted">{r.template?.name || 'Default'}</span>,
    },
    {
      key: 'issued',
      label: 'Issued',
      render: (r) => <span className="font-semibold text-text">{r._count?.certificates ?? 0}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => openEdit(r)}>
            <Edit2 size={13} /> Edit
          </Button>
          <Button
            type="button"
            size="sm"
            variant="tint"
            onClick={() => {
              setBackfillTarget(r)
              setBackfillResult(null)
              runBackfill(r, true)
            }}
          >
            <Play size={13} /> Backfill
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <Panel
        title="Practice Milestones"
        description="Configure rules that automatically award certificates when attendance is finalized."
        icon={Sparkles}
        action={
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus size={15} /> New Milestone
          </Button>
        }
      >
        <LoadState loading={loading} error={error} empty={!milestones.length} onRetry={onRefresh} />
        {!loading && !error && milestones.length > 0 && <Table columns={columns} rows={milestones} />}
      </Panel>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Milestone · ${editing.key}` : 'Create Practice Milestone'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <Field
              label="Key"
              required
              value={form.key}
              onChange={(e) => setForm({ ...form, key: e.target.value })}
              placeholder="e.g. classes_50"
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Field
              label="Certificate Title"
              required
              value={form.certificateTitle}
              onChange={(e) => setForm({ ...form, certificateTitle: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SelectField
              label="Metric Type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option value="CLASS_COUNT">CLASS_COUNT</option>
              <option value="TOTAL_HOURS">TOTAL_HOURS</option>
              <option value="STREAK_DAYS">STREAK_DAYS</option>
            </SelectField>
            <Field
              label="Threshold"
              type="number"
              min="1"
              required
              value={form.threshold}
              onChange={(e) => setForm({ ...form, threshold: e.target.value })}
            />
            <Field
              label="Sort Order"
              type="number"
              min="0"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
          </div>
          <SelectField
            label="Template Override (optional)"
            value={form.templateId}
            onChange={(e) => setForm({ ...form, templateId: e.target.value })}
          >
            <option value="">Use Default Active Template</option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} (v{tpl.version})
              </option>
            ))}
          </SelectField>
          <TextAreaField
            label="Body Template ({count}, {hours}, {streak}, {name})"
            rows={3}
            required
            value={form.bodyTemplate}
            onChange={(e) => setForm({ ...form, bodyTemplate: e.target.value })}
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-text cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active (evaluate automatically on attendance)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Milestone
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(backfillTarget)}
        onClose={() => {
          setBackfillTarget(null)
          setBackfillResult(null)
        }}
        title={backfillTarget ? `Milestone Backfill · ${backfillTarget.name}` : 'Backfill'}
      >
        {backfilling && !backfillResult ? (
          <LoadState loading />
        ) : (
          <div className="space-y-4 text-sm text-text">
            {backfillResult && (
              <div className="rounded-2xl border border-border bg-canvas/70 p-4 space-y-2">
                <p>
                  Scanned candidates: <strong>{backfillResult.scannedCount}</strong> · Eligible
                  without certificate: <strong>{backfillResult.eligibleCount}</strong>
                  {!backfillResult.dryRun && (
                    <>
                      {' '}
                      · Issued now: <strong>{backfillResult.issuedCount}</strong>
                    </>
                  )}
                </p>
                {backfillResult.samples?.length > 0 && (
                  <ul className="text-xs text-muted space-y-1 pt-2 border-t border-border-hairline">
                    {backfillResult.samples.map((s) => (
                      <li key={s.userId}>
                        {s.holderName} ({s.metricValue} / {s.threshold})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setBackfillTarget(null)
                  setBackfillResult(null)
                }}
              >
                Close
              </Button>
              {backfillResult?.dryRun && backfillResult.eligibleCount > 0 && (
                <Button
                  type="button"
                  loading={backfilling}
                  onClick={() => runBackfill(backfillTarget, false)}
                >
                  Confirm & Issue {backfillResult.eligibleCount} Certificate(s)
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
