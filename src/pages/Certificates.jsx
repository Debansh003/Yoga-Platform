import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import CertificatePreviewModal from '../components/certificates/CertificatePreviewModal'
import {
  useDownloadCertificate,
  useMyCertificates,
  useMyMilestones,
} from '../hooks/useCertificates'
import { useI18n } from '../hooks/useI18n'

function unitLabel(unit, t) {
  if (unit === 'hours') return t('certificates.unitHours')
  if (unit === 'days') return t('certificates.unitDays')
  return t('certificates.unitClasses')
}

function Certificates() {
  const { t } = useI18n()
  const [previewCert, setPreviewCert] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const [actionNotice, setActionNotice] = useState(null)

  const certificatesQuery = useMyCertificates()
  const milestonesQuery = useMyMilestones()
  const downloadMutation = useDownloadCertificate()

  const certificates = certificatesQuery.data?.certificates || []
  const summary = certificatesQuery.data?.summary || { total: 0, issued: 0, ready: 0 }
  const nextMilestone = milestonesQuery.data?.nextMilestone || null
  const allMilestones = milestonesQuery.data?.allMilestones || []

  async function copyVerificationLink(cert) {
    const url = `${window.location.origin}/verify/${cert.code}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(cert.id)
      setActionNotice(null)
      setTimeout(() => setCopiedId((prev) => (prev === cert.id ? null : prev)), 2200)
    } catch {
      setActionNotice({
        type: 'error',
        text: t('certificates.copyError'),
      })
    }
  }

  function shareOnLinkedIn(cert) {
    if (cert.status !== 'ISSUED') return
    const verificationUrl = `${window.location.origin}/verify/${cert.code}`
    const issuedDate = cert.issuedAt ? new Date(cert.issuedAt) : null
    const issueYear = issuedDate && !Number.isNaN(issuedDate.getTime()) ? issuedDate.getFullYear() : ''
    const issueMonth =
      issuedDate && !Number.isNaN(issuedDate.getTime()) ? issuedDate.getMonth() + 1 : ''

    const params = new URLSearchParams({
      startTask: 'CERTIFICATION_NAME',
      name: cert.title || 'Certificate of Completion',
      organizationName: cert.issuerName || 'ZenFlow Yoga',
      certUrl: verificationUrl,
      certId: cert.code,
    })
    if (issueYear) params.set('issueYear', String(issueYear))
    if (issueMonth) params.set('issueMonth', String(issueMonth))

    window.open(
      `https://www.linkedin.com/profile/add?${params.toString()}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  async function handleDownload(cert) {
    setActionNotice(null)
    try {
      await downloadMutation.mutateAsync(cert)
    } catch (err) {
      setActionNotice({
        type: err?.code === 'RENDER_PENDING' ? 'info' : 'error',
        text: err?.message || t('certificates.downloadError'),
      })
    }
  }

  return (
    <div className="space-y-8 text-text">
      {/* Page heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] uppercase text-primary">
            {t('certificates.eyebrow')}
          </p>
          <h1 className="font-heading text-3xl font-semibold text-text mt-2">
            {t('certificates.title')}
          </h1>
          <p className="text-sm text-muted mt-2 max-w-2xl">
            {t('certificates.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-surface border border-border rounded-2xl px-4 py-2.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t('certificates.earnedLabel')}
            </p>
            <p className="font-heading text-xl font-semibold text-primary">
              {summary.issued}
            </p>
          </div>
          <div className="bg-surface border border-border rounded-2xl px-4 py-2.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t('certificates.readyLabel')}
            </p>
            <p className="font-heading text-xl font-semibold text-text">
              {summary.ready}
            </p>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            actionNotice.type === 'error'
              ? 'border-rose/35 bg-rose-tint text-rose'
              : 'border-primary/35 bg-primary-tint text-text'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={17} className="shrink-0" />
            <span>{actionNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs font-semibold underline"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      {/* Milestone roadmap */}
      <section className="bg-surface border border-border rounded-3xl p-6 md:p-8 space-y-6 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="bg-amber-tint text-amber p-3 rounded-xl">
              <Sparkles size={21} />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-lg text-text">
                {t('certificates.roadmapTitle')}
              </h2>
              <p className="text-xs text-muted mt-0.5">
                {t('certificates.roadmapSubtitle')}
              </p>
            </div>
          </div>

          {nextMilestone && (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary-tint text-primary">
              {nextMilestone.progressPercent}% {t('certificates.completedTag')}
            </span>
          )}
        </div>

        {milestonesQuery.isLoading ? (
          <p className="text-sm text-muted">{t('common.loading')}</p>
        ) : milestonesQuery.isError ? (
          <p role="alert" className="text-sm text-rose">
            {milestonesQuery.error?.message || t('certificates.loadError')}
          </p>
        ) : (
          <div className="space-y-5">
            {nextMilestone ? (
              <div>
                <div className="flex items-center justify-between gap-3 text-sm mb-2.5">
                  <span className="font-semibold text-text">{nextMilestone.name}</span>
                  <span className="text-primary font-semibold">
                    {nextMilestone.current} / {nextMilestone.target}{' '}
                    {unitLabel(nextMilestone.unit, t)}
                  </span>
                </div>
                <div className="w-full h-3 bg-elevated rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, nextMilestone.progressPercent || 0))}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {allMilestones.length > 0
                  ? t('certificates.allMilestonesComplete')
                  : t('certificates.noMilestones')}
              </p>
            )}

            {allMilestones.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {allMilestones.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition-colors ${
                      item.completed
                        ? 'border-primary/40 bg-primary-tint/50'
                        : 'border-border bg-canvas/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-text truncate">{item.name}</p>
                      {item.completed ? (
                        <CheckCircle2 size={15} className="text-primary shrink-0" />
                      ) : (
                        <span className="text-[11px] font-semibold text-muted shrink-0">
                          {item.progressPercent ?? 0}%
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted mt-1">
                      {item.current ?? 0} / {item.threshold} {unitLabel(item.unit, t)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Certificates gallery */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-heading text-xl font-semibold text-text">
              {t('certificates.earnedHeading')}
            </h2>
            <p className="text-xs text-muted mt-1">{t('certificates.earnedSubtitle')}</p>
          </div>
          <span className="text-sm font-semibold text-primary">
            {certificates.length} {t('certificates.countSuffix')}
          </span>
        </div>

        {certificatesQuery.isLoading ? (
          <div className="bg-surface border border-border rounded-3xl p-10 text-center">
            <Loader2 size={24} className="mx-auto animate-spin text-primary" />
            <p className="text-sm text-muted mt-3">{t('common.loading')}</p>
          </div>
        ) : certificatesQuery.isError ? (
          <div role="alert" className="bg-surface border border-rose/35 rounded-3xl p-8 text-center">
            <p className="text-sm text-rose">
              {certificatesQuery.error?.message || t('certificates.loadError')}
            </p>
          </div>
        ) : certificates.length === 0 ? (
          <div className="bg-surface border border-border rounded-3xl px-6 py-14 text-center shadow-sm dark:shadow-none">
            <div className="w-16 h-16 mx-auto bg-amber-tint text-amber rounded-2xl flex items-center justify-center">
              <Award size={30} />
            </div>
            <h3 className="font-heading font-semibold text-lg text-text mt-5">
              {t('certificates.emptyTitle')}
            </h3>
            <p className="text-sm text-muted max-w-md mx-auto mt-2">
              {t('certificates.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {certificates.map((cert) => {
              const isRevoked = cert.status === 'REVOKED'
              const isPendingRender =
                !isRevoked &&
                (cert.renderStatus === 'PENDING' || cert.renderStatus === 'RENDERING')
              const isFailedRender = !isRevoked && cert.renderStatus === 'FAILED'

              return (
                <article
                  key={cert.id}
                  className="bg-surface border border-border rounded-3xl p-6 space-y-5 shadow-sm dark:shadow-none flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="bg-amber-tint text-amber p-3 rounded-xl">
                        <Award size={24} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isPendingRender && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-tint text-amber px-2.5 py-1 rounded-full">
                            <Clock size={12} />
                            {t('certificates.preparingPdf')}
                          </span>
                        )}
                        {isFailedRender && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-rose-tint text-rose px-2.5 py-1 rounded-full">
                            <AlertCircle size={12} />
                            {t('certificates.renderFailed')}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase px-3 py-1 rounded-full ${
                            isRevoked
                              ? 'bg-rose-tint text-rose'
                              : 'bg-primary-tint text-primary'
                          }`}
                        >
                          {isRevoked ? <ShieldAlert size={12} /> : <ShieldCheck size={12} />}
                          {cert.status}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-heading text-xl font-semibold text-text">
                        {cert.milestone?.name || cert.title}
                      </h3>
                      <p className="text-xs font-medium text-primary mt-0.5">{cert.title}</p>
                      <p className="text-sm text-muted mt-2 line-clamp-2">{cert.description}</p>

                      <div className="mt-3 space-y-1 text-xs text-muted">
                        <p>
                          {t('certificates.issuedOn')}{' '}
                          {new Date(cert.issuedAt).toLocaleDateString()}
                        </p>
                        <p>
                          {t('certificates.certifiedBy')} {cert.signerName}
                        </p>
                        <p className="font-mono text-[11px]">ID: {cert.code}</p>
                      </div>

                      {isRevoked && cert.revokedReason && (
                        <p className="mt-2 text-xs text-rose bg-rose-tint rounded-xl px-3 py-2">
                          {cert.revokedReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-border pt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(cert)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-elevated hover:bg-canvas text-xs font-semibold text-text transition-colors"
                    >
                      <Eye size={13} />
                      {t('certificates.preview')}
                    </button>

                    {!isRevoked && (
                      <button
                        type="button"
                        onClick={() => handleDownload(cert)}
                        disabled={downloadMutation.isPending}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        {downloadMutation.isPending ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Download size={13} />
                        )}
                        {t('certificates.downloadPdf')}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => copyVerificationLink(cert)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:bg-elevated text-xs font-semibold text-text transition-colors"
                    >
                      <Copy size={13} />
                      {copiedId === cert.id ? t('common.copied') : t('certificates.copyVerifyLink')}
                    </button>

                    {!isRevoked && (
                      <button
                        type="button"
                        onClick={() => shareOnLinkedIn(cert)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:bg-elevated text-xs font-semibold text-text transition-colors"
                      >
                        <ExternalLink size={13} />
                        LinkedIn
                      </button>
                    )}

                    <Link
                      to={`/verify/${cert.code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-primary hover:underline ml-auto"
                    >
                      <ShieldCheck size={13} />
                      Verify
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <CertificatePreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
        onDownload={handleDownload}
        onCopyVerifyLink={copyVerificationLink}
        onShareLinkedIn={shareOnLinkedIn}
        downloading={downloadMutation.isPending}
        copied={Boolean(previewCert && copiedId === previewCert.id)}
        t={t}
      />
    </div>
  )
}

export default Certificates
