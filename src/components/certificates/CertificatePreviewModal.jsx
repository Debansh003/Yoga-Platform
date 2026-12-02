import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'

function CertificatePreviewModal({
  certificate,
  onClose,
  onDownload,
  onCopyVerifyLink,
  onShareLinkedIn,
  downloading,
  copied,
  t,
}) {
  useEffect(() => {
    if (!certificate) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [certificate, onClose])

  if (!certificate) return null

  const isRevoked = certificate.status === 'REVOKED'
  const issuedDate = certificate.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—'
  const metrics = certificate.metrics || {}

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-preview-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-surface border border-border rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <Award size={16} className="text-primary" />
            <span>{t('certificates.previewHeading')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-muted hover:text-text hover:bg-elevated transition-colors"
            aria-label={t('common.close')}
          >
            <X size={20} />
          </button>
        </div>

        {/* Always warm print-paper preview canvas regardless of dark/light mode */}
        <div className="relative rounded-2xl bg-[#FAF6EF] text-[#26362B] border-2 border-[#48684B] p-2 sm:p-3 shadow-inner">
          <div className="border border-[#B8923A] rounded-xl px-5 py-8 sm:px-10 sm:py-10 text-center space-y-5">
            {isRevoked && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-semibold">
                <ShieldAlert size={14} />
                {t('certificates.revokedBadge')}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold tracking-[0.28em] uppercase text-[#48684B]">
                {certificate.issuerName || 'ZenFlow Yoga'}
              </p>
              <h2
                id="certificate-preview-title"
                className="font-heading text-2xl sm:text-3xl font-semibold tracking-wide uppercase text-[#26362B]"
              >
                {certificate.title || 'Certificate of Completion'}
              </h2>
              <div className="flex items-center justify-center gap-3 pt-1">
                <span className="h-px w-16 sm:w-24 bg-[#B8923A]" />
                <span className="w-2 h-2 rotate-45 bg-[#48684B]" />
                <span className="h-px w-16 sm:w-24 bg-[#B8923A]" />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-sm italic text-[#5D6E62]">This is to certify that</p>
              <p className="font-heading text-2xl sm:text-4xl font-semibold text-[#26362B] break-words">
                {certificate.holderName}
              </p>
              <div className="mx-auto h-px w-48 sm:w-64 bg-[#B8923A]" />
            </div>

            <p className="text-sm sm:text-base text-[#26362B]/90 max-w-xl mx-auto leading-relaxed">
              {certificate.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#DCE9D8]/55 border border-[#48684B]/35 rounded-xl px-4 py-3 text-center">
              <div>
                <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#5D6E62]">
                  Milestone
                </p>
                <p className="text-xs font-semibold text-[#26362B] mt-0.5">
                  {certificate.milestone?.name || 'Practice Achievement'}
                </p>
              </div>
              <div className="sm:border-x sm:border-[#B8923A]/50">
                <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#5D6E62]">
                  Practice Record
                </p>
                <p className="text-xs font-semibold text-[#26362B] mt-0.5">
                  {metrics.classes ?? 0} Classes · {metrics.hours ?? 0} Hours
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#5D6E62]">
                  Issued On
                </p>
                <p className="text-xs font-semibold text-[#26362B] mt-0.5">{issuedDate}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#B8923A]/35 flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
              <div className="text-center sm:text-left">
                <p className="font-semibold text-sm text-[#26362B]">
                  {certificate.signerName || 'Meera Kapoor'}
                </p>
                <p className="text-xs text-[#5D6E62]">
                  {certificate.signerTitle || 'Head of Practice, ZenFlow'}
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#48684B] font-medium">
                <ShieldCheck size={16} />
                <span className="font-mono tracking-wider font-semibold text-[#26362B]">
                  {certificate.code}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {!isRevoked && (
              <button
                type="button"
                onClick={() => onDownload(certificate)}
                disabled={downloading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                {t('certificates.downloadPdf')}
              </button>
            )}

            <button
              type="button"
              onClick={() => onCopyVerifyLink(certificate)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-elevated hover:bg-canvas text-sm font-semibold text-text transition-colors"
            >
              <Copy size={15} />
              {copied ? t('common.copied') : t('certificates.copyVerifyLink')}
            </button>

            {!isRevoked && (
              <button
                type="button"
                onClick={() => onShareLinkedIn(certificate)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface hover:bg-elevated text-sm font-semibold text-text transition-colors"
              >
                <ExternalLink size={15} />
                {t('certificates.addToLinkedIn')}
              </button>
            )}
          </div>

          <Link
            to={`/verify/${certificate.code}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ShieldCheck size={15} />
            {t('certificates.openPublicVerify')}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default CertificatePreviewModal
