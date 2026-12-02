import { useState } from 'react'
import { Edit2, Eye, FileText, Plus } from 'lucide-react'
import { api } from '../../../../lib/api'
import { supabase } from '../../../../services/supabase'
import Modal from '../../../../components/ui/Modal'
import { useToast } from '../../../../components/dashboard/shared/Toast'
import { Button, Field, LoadState, Panel, StatusBadge } from '../AdminUI'

const DEFAULT_FORM = {
  name: '',
  issuerName: 'ZenFlow Yoga',
  signerName: 'Meera Kapoor',
  signerTitle: 'Head of Practice, ZenFlow',
  background: '#FAF6EF',
  primary: '#48684B',
  gold: '#B8923A',
  isDefault: false,
  isActive: true,
}

export default function TemplatesManager({ templates, loading, error, onRefresh }) {
  const toast = useToast()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [saving, setSaving] = useState(false)
  const [previewingId, setPreviewingId] = useState(null)

  function openCreate() {
    setEditing(null)
    setForm(DEFAULT_FORM)
    setModalOpen(true)
  }

  function openEdit(tpl) {
    setEditing(tpl)
    setForm({
      name: tpl.name || '',
      issuerName: tpl.issuerName || 'ZenFlow Yoga',
      signerName: tpl.signerName || '',
      signerTitle: tpl.signerTitle || '',
      background: tpl.layout?.colors?.background || '#FAF6EF',
      primary: tpl.layout?.colors?.primary || '#48684B',
      gold: tpl.layout?.colors?.gold || '#B8923A',
      isDefault: Boolean(tpl.isDefault),
      isActive: Boolean(tpl.isActive),
    })
    setModalOpen(true)
  }

  async function handleSave(event) {
    event.preventDefault()
    try {
      setSaving(true)
      const payload = {
        name: form.name.trim(),
        issuerName: form.issuerName.trim(),
        signerName: form.signerName.trim() || null,
        signerTitle: form.signerTitle.trim() || null,
        isDefault: form.isDefault,
        isActive: form.isActive,
        layout: {
          colors: {
            background: form.background,
            primary: form.primary,
            gold: form.gold,
          },
        },
      }
      if (editing) {
        await api.patch(`/api/admin/certificate-templates/${editing.id}`, payload)
        toast.success('Template updated', payload.name)
      } else {
        await api.post('/api/admin/certificate-templates', payload)
        toast.success('Template created', payload.name)
      }
      setModalOpen(false)
      onRefresh?.()
    } catch (err) {
      toast.error('Unable to save template', err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handlePreviewPdf(tpl) {
    try {
      setPreviewingId(tpl.id)
      const {
        data: { session },
      } = await supabase.auth.getSession()
      const apiBase = import.meta.env.VITE_API_BASE_URL || ''
      const res = await fetch(`${apiBase}/api/admin/certificate-templates/${tpl.id}/preview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({}),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.error || 'Preview render failed')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (err) {
      toast.error('Preview failed', err.message)
    } finally {
      setPreviewingId(null)
    }
  }

  return (
    <>
      <Panel
        title="Certificate Templates"
        description="Configure parchment layout colors, issuer/signer copy, and stream instant vector-rendered PDF previews."
        icon={FileText}
        action={
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus size={15} /> New Template
          </Button>
        }
      >
        <LoadState loading={loading} error={error} empty={!templates.length} onRetry={onRefresh} />

        {!loading && !error && templates.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-2xl border border-border bg-canvas/60 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading text-lg font-semibold text-text">{tpl.name}</h3>
                      {tpl.isDefault && <StatusBadge status="ACTIVE" label="DEFAULT" />}
                    </div>
                    <p className="text-xs text-muted mt-1">
                      v{tpl.version} · {tpl.issuerName} · Signer: {tpl.signerName || '—'}
                    </p>
                  </div>
                  <StatusBadge status={tpl.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>

                <div className="flex items-center gap-3 text-xs text-muted">
                  {[
                    { label: 'Paper', hex: tpl.layout?.colors?.background || '#FAF6EF' },
                    { label: 'Primary', hex: tpl.layout?.colors?.primary || '#48684B' },
                    { label: 'Accent', hex: tpl.layout?.colors?.gold || '#B8923A' },
                  ].map((swatch) => (
                    <span
                      key={swatch.label}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-border"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span>{swatch.label}</span>
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" size="sm" variant="secondary" onClick={() => openEdit(tpl)}>
                    <Edit2 size={13} /> Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="tint"
                    loading={previewingId === tpl.id}
                    onClick={() => handlePreviewPdf(tpl)}
                  >
                    <Eye size={13} /> Preview Real PDF
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Template · ${editing.name}` : 'Create Certificate Template'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Template Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Field
              label="Issuer Name"
              required
              value={form.issuerName}
              onChange={(e) => setForm({ ...form, issuerName: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Signer Name"
              value={form.signerName}
              onChange={(e) => setForm({ ...form, signerName: e.target.value })}
            />
            <Field
              label="Signer Title"
              value={form.signerTitle}
              onChange={(e) => setForm({ ...form, signerTitle: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field
              label="Paper Hex"
              value={form.background}
              onChange={(e) => setForm({ ...form, background: e.target.value })}
            />
            <Field
              label="Primary Hex"
              value={form.primary}
              onChange={(e) => setForm({ ...form, primary: e.target.value })}
            />
            <Field
              label="Gold Accent Hex"
              value={form.gold}
              onChange={(e) => setForm({ ...form, gold: e.target.value })}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-text">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              />
              Set as default template
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Template
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
