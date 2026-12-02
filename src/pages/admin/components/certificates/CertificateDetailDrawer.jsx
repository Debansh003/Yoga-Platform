import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { api } from '../../../../lib/api'
import Modal from '../../../../components/ui/Modal'
import { useToast } from '../../../../components/dashboard/shared/Toast'
import { Button, LoadState, StatusBadge, TextAreaField } from '../AdminUI'
import { formatAdminDate } from '../adminUtils'

export default function CertificateDetailDrawer({ certificateId, onClose, onUpdated }) {
  const toast = useToast()
  const [reasonMode, setReasonMode] = useState(null) // 'revoke' | 'reinstate' | null
  const [reason, setReason] = useState('')
  const [acting, setActing] = useState(false)

  const detailQuery = useQuery({
    queryKey: ['admin-certificate-detail', certificateId],
    enabled: Boolean(certificateId),
    queryFn: () => api.get(`/api/admin/certificates/${certificateId}`),
  })

  const cert = detailQuery.data?.certificate

  async function submitAction(path, body = undefined, successMsg = 'Action completed') {
    if (!cert) return
    try {
      setActing(true)
      await api.post(`/api/admin/certificates/${cert.id}/${path}`, body)
      toast.success(successMsg, cert.code)
      setReasonMode(null)
      setReason('')
      await detailQuery.refetch()
      onUpdated?.()
    } catch (err) {
      toast.error('Operation failed', err.message)
    } finally {
      setActing(false)
    }
  }

  return (
    <Modal
      isOpen={Boolean(certificateId)}
      onClose={() => {
        setReasonMode(null)
        setReason('')
        onClose()
      }}
      title={cert ? `Certificate · ${cert.code}` : 'Certificate Details'}
    >
      <LoadState
        loading={detailQuery.isLoading}
        error={detailQuery.error?.message}
        onRetry={() => detailQuery.refetch()}
      />

      {cert && (
        <div className="space-y-5 text-sm text-text">
          <div className="rounded-2xl border border-border bg-canvas/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-heading text-lg font-semibold text-text">
                {cert.milestone?.name || cert.title}
              </p>
              <div className="flex items-center gap-2">
                <StatusBadge status={cert.renderStatus} />
                <StatusBadge status={cert.status} />
              </div>
            </div>
            <p className="text-xs text-muted">
              Holder: <span className="font-semibold text-text">{cert.holderName}</span>{' '}
              ({cert.user?.email || cert.userId})
            </p>
            <p className="text-xs text-muted">
              Issued {formatAdminDate(cert.issuedAt, true)} · Template {cert.template?.name || 'Default'} v
              {cert.templateVersion} · Verified {cert.verifyCount || 0}×
            </p>
            {cert.lastRenderError && (
              <p className="text-xs text-rose bg-rose-tint rounded-xl px-3 py-2 font-mono">
                Render error: {cert.lastRenderError}
              </p>
            )}
            {cert.status === 'REVOKED' && cert.revokedReason && (
              <p className="text-xs text-rose bg-rose-tint rounded-xl px-3 py-2">
                Revoked: {cert.revokedReason} ({formatAdminDate(cert.revokedAt, true)})
              </p>
            )}
          </div>

          {reasonMode && (
            <div className="rounded-2xl border border-border bg-elevated/60 p-4 space-y-3">
              <TextAreaField
                label={reasonMode === 'revoke' ? 'Revocation Reason (required)' : 'Reinstatement Reason (required)'}
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why this status change is being audited..."
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={acting}
                  onClick={() => {
                    setReasonMode(null)
                    setReason('')
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={reasonMode === 'revoke' ? 'danger' : 'primary'}
                  loading={acting}
                  disabled={reason.trim().length < 5}
                  onClick={() =>
                    submitAction(
                      reasonMode,
                      { reason: reason.trim() },
                      reasonMode === 'revoke' ? 'Certificate revoked' : 'Certificate reinstated',
                    )
                  }
                >
                  {reasonMode === 'revoke' ? 'Confirm Revoke' : 'Confirm Reinstate'}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={acting}
              onClick={() => submitAction('regenerate', {}, 'PDF regeneration queued')}
            >
              <RefreshCw size={14} /> Regenerate PDF
            </Button>

            {cert.status === 'ISSUED' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={acting}
                onClick={() => submitAction('resend', {}, 'In-app notification resent')}
              >
                <Mail size={14} /> Resend Notification
              </Button>
            )}

            {cert.status === 'ISSUED' ? (
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={acting}
                onClick={() => {
                  setReasonMode('revoke')
                  setReason('')
                }}
              >
                <Ban size={14} /> Revoke
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="tint"
                disabled={acting}
                onClick={() => {
                  setReasonMode('reinstate')
                  setReason('')
                }}
              >
                <RotateCcw size={14} /> Reinstate
              </Button>
            )}

            <Link
              to={`/verify/${cert.code}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline px-2 py-1.5"
            >
              <ExternalLink size={14} /> Verify Page
            </Link>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Clock size={13} className="text-primary" /> Event Timeline
            </h4>
            {cert.events?.length ? (
              <ul className="max-h-56 overflow-y-auto divide-y divide-border-hairline rounded-2xl border border-border px-3">
                {cert.events.map((evt) => (
                  <li key={evt.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-text flex items-center gap-1.5">
                        <CheckCircle2 size={12} className="text-primary shrink-0" />
                        {evt.type}
                      </p>
                      {evt.metadata?.reason && (
                        <p className="text-muted mt-0.5">Reason: {evt.metadata.reason}</p>
                      )}
                      {evt.actor && (
                        <p className="text-text-subtle mt-0.5">
                          By {evt.actor.name || evt.actor.email}
                        </p>
                      )}
                    </div>
                    <time className="text-muted shrink-0">
                      {formatAdminDate(evt.createdAt, true)}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No recorded events yet.</p>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
