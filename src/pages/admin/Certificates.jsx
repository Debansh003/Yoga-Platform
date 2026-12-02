import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  FileImage,
  Plus,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import CertificateDetailDrawer from './components/certificates/CertificateDetailDrawer'
import MilestonesManager from './components/certificates/MilestonesManager'
import TemplatesManager from './components/certificates/TemplatesManager'
import {
  Button,
  Field,
  FilterTabs,
  LoadState,
  Metric,
  Notice,
  Page,
  Panel,
  SelectField,
  StatusBadge,
  Table,
  TextAreaField,
} from './components/AdminUI'
import { formatAdminDate } from './components/adminUtils'

export default function AdminCertificates() {
  const toast = useToast()
  const [tab, setTab] = useState('REGISTRY') // REGISTRY | MILESTONES | TEMPLATES
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [renderFilter, setRenderFilter] = useState('ALL')
  const [selectedCertId, setSelectedCertId] = useState(null)

  const [issueOpen, setIssueOpen] = useState(false)
  const [issuing, setIssuing] = useState(false)
  const [issueForm, setIssueForm] = useState({
    userId: '',
    milestoneId: '',
    title: 'Certificate of Completion',
    holderName: '',
    description: '',
    reason: '',
  })

  const certsQuery = useQuery({
    queryKey: ['admin-certificates', statusFilter, renderFilter, search],
    queryFn: () => {
      const params = new URLSearchParams()
      if (statusFilter !== 'ALL') params.set('status', statusFilter)
      if (renderFilter !== 'ALL') params.set('renderStatus', renderFilter)
      if (search.trim()) params.set('q', search.trim())
      return api.get(`/api/admin/certificates?${params.toString()}`)
    },
  })

  const milestonesQuery = useQuery({
    queryKey: ['admin-milestones'],
    queryFn: () => api.get('/api/admin/milestones'),
  })

  const templatesQuery = useQuery({
    queryKey: ['admin-certificate-templates'],
    queryFn: () => api.get('/api/admin/certificate-templates'),
  })

  const stats = certsQuery.data?.stats || {}
  const certificates = certsQuery.data?.certificates || []
  const milestones = milestonesQuery.data?.milestones || []
  const templates = templatesQuery.data?.templates || []

  async function handleManualIssue(event) {
    event.preventDefault()
    try {
      setIssuing(true)
      const payload = {
        userId: issueForm.userId.trim(),
        ...(issueForm.milestoneId ? { milestoneId: issueForm.milestoneId } : {}),
        ...(issueForm.title.trim() ? { title: issueForm.title.trim() } : {}),
        ...(issueForm.holderName.trim() ? { holderName: issueForm.holderName.trim() } : {}),
        ...(issueForm.description.trim() ? { description: issueForm.description.trim() } : {}),
        reason: issueForm.reason.trim(),
      }
      const res = await api.post('/api/admin/certificates/issue', payload)
      toast.success('Certificate manually issued', res.certificate?.code || '')
      setIssueOpen(false)
      setIssueForm({
        userId: '',
        milestoneId: '',
        title: 'Certificate of Completion',
        holderName: '',
        description: '',
        reason: '',
      })
      await certsQuery.refetch()
    } catch (err) {
      toast.error('Manual issue failed', err.message)
    } finally {
      setIssuing(false)
    }
  }

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (r) => <span className="font-mono text-xs font-semibold text-text">{r.code}</span>,
    },
    {
      key: 'holder',
      label: 'Recipient',
      render: (r) => (
        <div>
          <p className="font-semibold text-text">{r.holderName}</p>
          <p className="text-xs text-muted">{r.user?.email || r.userId}</p>
        </div>
      ),
    },
    {
      key: 'milestone',
      label: 'Milestone',
      render: (r) => <span className="text-xs text-text">{r.milestone?.name || r.title}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'render',
      label: 'PDF',
      render: (r) => <StatusBadge status={r.renderStatus} />,
    },
    {
      key: 'issuedAt',
      label: 'Issued',
      render: (r) => <span className="text-xs text-muted">{formatAdminDate(r.issuedAt)}</span>,
    },
    {
      key: 'actions',
      label: 'Inspect',
      render: (r) => (
        <Button type="button" size="sm" variant="secondary" onClick={() => setSelectedCertId(r.id)}>
          <Eye size={13} /> Details
        </Button>
      ),
    },
  ]

  return (
    <Page
      eyebrow="CERTIFICATION OPERATIONS"
      title="Certificates & Templates"
      description="Manage milestone awards, inspect PDF rendering health, configure templates, and audit revocations."
      icon={Award}
      actions={
        <Button type="button" size="sm" onClick={() => setIssueOpen(true)}>
          <Plus size={15} /> Manual Issue
        </Button>
      }
    >
      {stats.failedRender > 0 && (
        <Notice type="error">
          {stats.failedRender} certificate PDF render{stats.failedRender === 1 ? '' : 's'} failed. Filter by
          FAILED below to inspect errors and queue regeneration.
        </Notice>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Metric label="Active Issued" value={stats.issued ?? '—'} icon={CheckCircle2} tone="sage" />
        <Metric label="Render Queue" value={stats.pendingRender ?? '—'} icon={Clock} tone="amber" />
        <Metric
          label="Render Failures"
          value={stats.failedRender ?? '—'}
          icon={AlertTriangle}
          tone={stats.failedRender ? 'rose' : 'sage'}
        />
        <Metric label="Revoked" value={stats.revoked ?? '—'} icon={XCircle} tone="rose" />
      </div>

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'REGISTRY', label: 'Issued Registry', icon: Award },
          { value: 'MILESTONES', label: 'Milestones & Backfill', icon: Sparkles, count: milestones.length },
          { value: 'TEMPLATES', label: 'Templates & Assets', icon: FileImage, count: templates.length },
        ]}
      />

      {tab === 'REGISTRY' && (
        <Panel
          title="Issued Certificates"
          description="Search by verification code, recipient name, or student email."
          icon={Award}
        >
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ZF-code, recipient, or email..."
                className="w-full pl-10 pr-4 py-2.5 rounded-[14px] border border-border-subtle bg-canvas/60 text-sm text-text outline-none focus:border-primary"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-[14px] border border-border-subtle bg-canvas/60 px-3.5 py-2.5 text-sm text-text"
            >
              <option value="ALL">All Statuses</option>
              <option value="ISSUED">Issued</option>
              <option value="REVOKED">Revoked</option>
            </select>

            <select
              value={renderFilter}
              onChange={(e) => setRenderFilter(e.target.value)}
              className="rounded-[14px] border border-border-subtle bg-canvas/60 px-3.5 py-2.5 text-sm text-text"
            >
              <option value="ALL">All PDF States</option>
              <option value="READY">Ready</option>
              <option value="PENDING">Pending</option>
              <option value="RENDERING">Rendering</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <LoadState
            loading={certsQuery.isLoading}
            error={certsQuery.error?.message}
            empty={!certificates.length}
            emptyText="No certificates match the selected filters."
            onRetry={() => certsQuery.refetch()}
          />
          {!certsQuery.isLoading && !certsQuery.isError && certificates.length > 0 && (
            <Table columns={columns} rows={certificates} />
          )}
        </Panel>
      )}

      {tab === 'MILESTONES' && (
        <MilestonesManager
          milestones={milestones}
          templates={templates}
          loading={milestonesQuery.isLoading}
          error={milestonesQuery.error?.message}
          onRefresh={() => milestonesQuery.refetch()}
        />
      )}

      {tab === 'TEMPLATES' && (
        <TemplatesManager
          templates={templates}
          loading={templatesQuery.isLoading}
          error={templatesQuery.error?.message}
          onRefresh={() => templatesQuery.refetch()}
        />
      )}

      <CertificateDetailDrawer
        certificateId={selectedCertId}
        onClose={() => setSelectedCertId(null)}
        onUpdated={() => certsQuery.refetch()}
      />

      <Modal
        isOpen={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Manual Certificate Issuance"
      >
        <form onSubmit={handleManualIssue} className="space-y-4">
          <Field
            label="Student User ID"
            required
            value={issueForm.userId}
            onChange={(e) => setIssueForm({ ...issueForm, userId: e.target.value })}
            placeholder="User ID from Users & Members"
          />
          <SelectField
            label="Milestone (optional)"
            value={issueForm.milestoneId}
            onChange={(e) => setIssueForm({ ...issueForm, milestoneId: e.target.value })}
          >
            <option value="">Custom / Ad-Hoc Recognition</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.key})
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Certificate Title"
              value={issueForm.title}
              onChange={(e) => setIssueForm({ ...issueForm, title: e.target.value })}
            />
            <Field
              label="Holder Name Override (optional)"
              value={issueForm.holderName}
              onChange={(e) => setIssueForm({ ...issueForm, holderName: e.target.value })}
            />
          </div>
          <TextAreaField
            label="Custom Body Description (optional if milestone chosen)"
            rows={2}
            value={issueForm.description}
            onChange={(e) => setIssueForm({ ...issueForm, description: e.target.value })}
          />
          <TextAreaField
            label="Audit Reason (required)"
            rows={2}
            required
            value={issueForm.reason}
            onChange={(e) => setIssueForm({ ...issueForm, reason: e.target.value })}
            placeholder="Reason logged in CertificateEvent and AuditLog..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIssueOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={issuing}>
              Issue Certificate
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
