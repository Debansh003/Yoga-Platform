import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  GraduationCap,
  PauseCircle,
  RotateCcw,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  ConfirmDialog,
  FilterTabs,
  LoadState,
  Metric,
  Notice,
  Page,
  Panel,
  StatusBadge,
  TextAreaField,
} from './components/AdminUI'

const REJECT_PRESETS = [
  'Incomplete teaching certification documentation',
  'Insufficient teaching experience for studio tier',
  'Missing or unreachable intro teaching video',
]

function DetailItem({ label, value }) {
  return (
    <div className="rounded-xl border border-border-hairline bg-canvas p-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-text-subtle">{label}</p>
      <p className="mt-1 whitespace-pre-line text-sm font-medium text-text">
        {value || 'Not provided'}
      </p>
    </div>
  )
}

export default function InstructorApplications() {
  const toast = useToast()
  const [status, setStatus] = useState('ALL')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState(null)
  const [detail, setDetail] = useState(null)

  const [confirmAction, setConfirmAction] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['instructor-applications', status, search],
    queryFn: () =>
      api.get(
        `/api/admin/instructor-applications?status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`,
      ),
  })

  const applications = data?.applications || []
  const pendingCount = applications.filter((a) => a.approvalStatus === 'PENDING').length
  const approvedCount = applications.filter((a) => a.approvalStatus === 'APPROVED').length
  const suspendedCount = applications.filter((a) => a.approvalStatus === 'SUSPENDED').length

  async function runAction(path, body, successLabel) {
    try {
      setSubmitting(true)
      setNotice(null)
      await api.post(path, body)
      setNotice({ type: 'success', text: successLabel })
      toast.success('Instructor queue updated', successLabel)
      await refetch()
      return true
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function openDetail(applicationId) {
    try {
      const result = await api.get(`/api/admin/instructor-applications/${applicationId}`)
      setDetail(result.application)
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleConfirmSubmit() {
    if (!confirmAction) return
    const ok = await runAction(confirmAction.path, {}, confirmAction.successText)
    setConfirmAction(null)
    if (ok && detail?.id === confirmAction.id) {
      setDetail(null)
    }
  }

  async function handleRejectSubmit(event) {
    event.preventDefault()
    if (!rejectTarget) return
    const ok = await runAction(
      `/api/admin/instructor-applications/${rejectTarget.id}/reject`,
      { reason: rejectReason.trim() },
      `Rejected application for ${rejectTarget.user?.name || 'applicant'}.`,
    )
    if (ok) {
      if (detail?.id === rejectTarget.id) setDetail(null)
      setRejectTarget(null)
      setRejectReason('')
    }
  }

  return (
    <Page
      eyebrow="CREDENTIAL GOVERNANCE"
      title="Instructor Applications"
      description="Inspect teaching credentials, approve qualified applicants, and manage active or suspended instructors."
      icon={GraduationCap}
    >
      <div className="grid gap-4 sm:grid-cols-4">
        <Metric label="Loaded applications" value={isLoading ? '…' : applications.length} icon={GraduationCap} tone="sage" />
        <Metric label="Pending review" value={isLoading ? '…' : pendingCount} icon={Clock} tone="amber" />
        <Metric label="Approved" value={isLoading ? '…' : approvedCount} icon={UserCheck} tone="teal" />
        <Metric label="Suspended" value={isLoading ? '…' : suspendedCount} icon={PauseCircle} tone="rose" />
      </div>

      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <Panel
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-subtle pointer-events-none" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search applicant name or email…"
                aria-label="Search instructor applications"
                className="w-full h-10 rounded-xl border border-border-subtle bg-canvas/70 pl-10 pr-3 text-xs sm:text-sm text-text placeholder:text-text-subtle outline-none focus:border-primary"
              />
            </div>

            <FilterTabs
              value={status}
              onChange={setStatus}
              options={['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((value) => ({
                value,
                label: value === 'ALL' ? 'All' : value,
              }))}
            />
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && applications.length === 0}
          emptyText="No instructor applications found for this filter."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && applications.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] uppercase tracking-wider text-text-subtle">
                  <th className="px-6 py-3 font-semibold">Applicant</th>
                  <th className="px-4 py-3 font-semibold">Experience</th>
                  <th className="px-4 py-3 font-semibold">Specialties</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {applications.map((application) => (
                  <tr key={application.id} className="hover:bg-elevated/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-text">{application.user?.name}</p>
                      <p className="text-xs text-muted font-mono">{application.user?.email}</p>
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-text">
                      {application.yearsExperience ?? '—'} years
                    </td>
                    <td className="px-4 py-4 text-xs text-muted max-w-xs truncate">
                      {application.specialties?.join(', ') || '—'}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={application.approvalStatus} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openDetail(application.id)}
                          title="Inspect application"
                        >
                          <Eye size={14} /> Review
                        </Button>
                        {application.approvalStatus === 'PENDING' && (
                          <>
                            <Button
                              type="button"
                              variant="tint"
                              size="sm"
                              onClick={() =>
                                setConfirmAction({
                                  id: application.id,
                                  path: `/api/admin/instructor-applications/${application.id}/approve`,
                                  title: 'Approve instructor application?',
                                  description: `Promote ${application.user?.name || application.user?.email} to an active approved INSTRUCTOR.`,
                                  confirmLabel: 'Approve Instructor',
                                  variant: 'primary',
                                  successText: `Approved ${application.user?.name || 'applicant'}.`,
                                })
                              }
                            >
                              <CheckCircle2 size={14} /> Approve
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setRejectReason('')
                                setRejectTarget(application)
                              }}
                            >
                              <XCircle size={14} /> Reject
                            </Button>
                          </>
                        )}
                        {application.approvalStatus === 'APPROVED' && (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() =>
                              setConfirmAction({
                                id: application.id,
                                path: `/api/admin/instructors/${application.id}/suspend`,
                                title: 'Suspend instructor account?',
                                description: `Temporarily suspend ${application.user?.name || 'this instructor'} from studio teaching access.`,
                                confirmLabel: 'Suspend',
                                variant: 'danger',
                                successText: `Suspended ${application.user?.name || 'instructor'}.`,
                              })
                            }
                          >
                            <PauseCircle size={14} /> Suspend
                          </Button>
                        )}
                        {application.approvalStatus === 'SUSPENDED' && (
                          <Button
                            type="button"
                            variant="tint"
                            size="sm"
                            onClick={() =>
                              setConfirmAction({
                                id: application.id,
                                path: `/api/admin/instructors/${application.id}/reinstate`,
                                title: 'Reinstate instructor account?',
                                description: `Restore active teaching privileges for ${application.user?.name || 'this instructor'}.`,
                                confirmLabel: 'Reinstate',
                                variant: 'primary',
                                successText: `Reinstated ${application.user?.name || 'instructor'}.`,
                              })
                            }
                          >
                            <RotateCcw size={14} /> Reinstate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Application Detail Modal */}
      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Application · ${detail?.user?.name || 'Instructor'}`}
      >
        {detail && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-hairline">
              <span className="text-xs font-mono text-muted">{detail.user?.email}</span>
              <StatusBadge status={detail.approvalStatus} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailItem label="Experience" value={`${detail.yearsExperience ?? '—'} years`} />
              <DetailItem label="Timezone" value={detail.timezone} />
              <DetailItem label="Languages" value={detail.languages?.join(', ')} />
              <DetailItem label="Specialties" value={detail.specialties?.join(', ')} />
            </div>

            <DetailItem label="Certifications" value={detail.certifications?.join(', ')} />
            <DetailItem label="Professional Bio" value={detail.bio} />
            {detail.socialLinks && (
              <DetailItem
                label="Social Links"
                value={Object.entries(detail.socialLinks)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join('\n')}
              />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {detail.photoUrl ? (
                <a
                  href={detail.photoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  View Profile Photo <ExternalLink size={13} />
                </a>
              ) : (
                <DetailItem label="Profile Photo" value="Not provided" />
              )}
              {detail.introVideoUrl ? (
                <a
                  href={detail.introVideoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  Watch Intro Video <ExternalLink size={13} />
                </a>
              ) : (
                <DetailItem label="Introductory Video" value="Not provided" />
              )}
            </div>

            {detail.approvalStatus === 'PENDING' && (
              <div className="flex justify-end gap-2 pt-3 border-t border-border-hairline">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setRejectReason('')
                    setRejectTarget(detail)
                  }}
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      id: detail.id,
                      path: `/api/admin/instructor-applications/${detail.id}/approve`,
                      title: 'Approve instructor application?',
                      description: `Promote ${detail.user?.name || detail.user?.email} to an active approved INSTRUCTOR.`,
                      confirmLabel: 'Approve Instructor',
                      variant: 'primary',
                      successText: `Approved ${detail.user?.name || 'applicant'}.`,
                    })
                  }
                >
                  Approve Application
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmSubmit}
        title={confirmAction?.title || 'Confirm action'}
        description={confirmAction?.description}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        variant={confirmAction?.variant || 'primary'}
        loading={submitting}
      />

      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Instructor Application"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <p className="text-xs text-muted">
            Optionally share constructive feedback with{' '}
            <strong className="text-text">{rejectTarget?.user?.name || 'this applicant'}</strong>.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRejectReason(preset)}
                className="rounded-full border border-border-subtle bg-canvas px-2.5 py-1 text-[11px] text-muted hover:text-text cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>

          <TextAreaField
            label="Rejection reason (optional)"
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason communicated to applicant…"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={submitting}>
              Reject Application
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
