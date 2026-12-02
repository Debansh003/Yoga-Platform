import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Copy,
  FileCheck2,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from 'lucide-react'
import { useVerifyCertificate } from '../hooks/useCertificates'
import { useI18n } from '../hooks/useI18n'

function Verify() {
  const { code: routeCode } = useParams()
  const navigate = useNavigate()
  const { t } = useI18n()

  const initialCode = String(routeCode || '').trim().toUpperCase()
  const [draftCode, setDraftCode] = useState(null)
  const [copied, setCopied] = useState(false)

  const inputValue = draftCode ?? initialCode

  const { data, isLoading, isError, error } = useVerifyCertificate(initialCode)

  function handleSearchSubmit(event) {
    event.preventDefault()
    const clean = inputValue.trim().toUpperCase()
    if (!clean) return
    setDraftCode(null)
    navigate(`/verify/${encodeURIComponent(clean)}`)
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback ignored on restricted clipboard permissions
    }
  }

  const isIssued = data?.valid && data?.status === 'ISSUED'
  const isRevoked = data && !data.valid && data.status === 'REVOKED'
  const isRateLimited = isError && error?.status === 429
  const isNotFound = isError && (error?.status === 404 || error?.code === 'NOT_FOUND')

  return (
    <div className="min-h-screen bg-canvas text-text flex flex-col">
      <header className="border-b border-border bg-surface/80 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2 font-heading font-semibold text-lg text-text">
            <Award size={20} className="text-primary" />
            <span>ZenFlow</span>
            <span className="text-xs font-sans font-medium text-muted hidden sm:inline">
              · {t('verify.headerTag')}
            </span>
          </Link>

          <Link
            to="/dashboard/certificates"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft size={15} />
            {t('verify.backToApp')}
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        <section className="space-y-3 text-center">
          <p className="text-xs font-bold tracking-[0.22em] uppercase text-primary">
            {t('verify.eyebrow')}
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-text">
            {t('verify.title')}
          </h1>
          <p className="text-sm text-muted max-w-xl mx-auto">
            {t('verify.subtitle')}
          </p>
        </section>

        <form
          onSubmit={handleSearchSubmit}
          className="bg-surface border border-border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-3 shadow-sm dark:shadow-none"
        >
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={inputValue}
              onChange={(event) => setDraftCode(event.target.value.toUpperCase())}
              placeholder={t('verify.inputPlaceholder')}
              aria-label={t('verify.inputPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-canvas text-text font-mono text-sm tracking-wider placeholder:font-sans placeholder:tracking-normal placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold transition-colors shrink-0"
          >
            {t('verify.checkButton')}
          </button>
        </form>

        {!initialCode ? (
          <div className="bg-surface border border-border rounded-3xl p-8 text-center space-y-3">
            <ShieldCheck size={34} className="mx-auto text-primary" />
            <h2 className="font-heading text-lg font-semibold text-text">
              {t('verify.emptyTitle')}
            </h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              {t('verify.emptyBody')}
            </p>
          </div>
        ) : isLoading ? (
          <div className="bg-surface border border-border rounded-3xl p-10 text-center space-y-3">
            <div className="w-10 h-10 mx-auto rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm text-muted">{t('verify.checking')}</p>
          </div>
        ) : isRateLimited ? (
          <div role="alert" className="bg-surface border border-amber/40 rounded-3xl p-8 text-center space-y-3">
            <AlertTriangle size={34} className="mx-auto text-amber" />
            <h2 className="font-heading text-xl font-semibold text-text">
              {t('verify.rateLimitedTitle')}
            </h2>
            <p className="text-sm text-muted">{error?.message}</p>
          </div>
        ) : isNotFound || isError ? (
          <div role="alert" className="bg-surface border border-rose/35 rounded-3xl p-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-tint text-rose flex items-center justify-center">
              <ShieldX size={28} />
            </div>
            <h2 className="font-heading text-xl font-semibold text-text">
              {t('verify.notFoundTitle')}
            </h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              {t('verify.notFoundBody')}
            </p>
            <p className="font-mono text-xs text-muted pt-1">{initialCode}</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Status Banner */}
            {isIssued ? (
              <div className="rounded-2xl border border-primary/35 bg-primary-tint px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 size={24} className="text-primary shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-text">
                      {t('verify.validBannerTitle')}
                    </p>
                    <p className="text-xs text-muted">
                      {t('verify.validBannerBody')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-border text-xs font-semibold text-text hover:bg-elevated transition-colors shrink-0"
                >
                  <Copy size={14} />
                  {copied ? t('common.copied') : t('certificates.copyVerifyLink')}
                </button>
              </div>
            ) : isRevoked ? (
              <div role="alert" className="rounded-2xl border border-rose/40 bg-rose-tint px-5 py-4 flex items-start gap-3">
                <ShieldAlert size={24} className="text-rose shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-rose">
                    {t('verify.revokedBannerTitle')}
                  </p>
                  <p className="text-xs text-text/80 mt-0.5">
                    {data.revokedReason || t('verify.revokedDefaultReason')}
                    {data.revokedAt
                      ? ` (${new Date(data.revokedAt).toLocaleDateString()})`
                      : ''}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Credential Summary Card (Light print parchment accent) */}
            <article className="bg-[#FAF6EF] text-[#26362B] border-2 border-[#48684B] rounded-3xl p-2.5 sm:p-3 shadow-sm">
              <div className="border border-[#B8923A] rounded-2xl p-6 sm:p-9 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#B8923A]/35 pb-5">
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#48684B]">
                      {data.issuerName || 'ZenFlow Yoga'}
                    </p>
                    <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#26362B] mt-1">
                      {data.title}
                    </h2>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase ${
                      isIssued
                        ? 'bg-[#DCE9D8] text-[#26362B] border border-[#48684B]/40'
                        : 'bg-rose-100 text-rose-800 border border-rose-300'
                    }`}
                  >
                    {data.status}
                  </span>
                </div>

                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#5D6E62] font-semibold">
                    {t('verify.recipientLabel')}
                  </p>
                  <p className="font-heading text-2xl sm:text-3xl font-semibold text-[#26362B]">
                    {data.holderName}
                  </p>
                  <p className="text-sm text-[#26362B]/85 leading-relaxed pt-1">
                    {data.description}
                  </p>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#DCE9D8]/50 border border-[#48684B]/30 rounded-2xl p-4">
                  <div>
                    <dt className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#5D6E62]">
                      {t('verify.milestoneLabel')}
                    </dt>
                    <dd className="text-sm font-semibold text-[#26362B] mt-1">
                      {data.milestoneName || 'Practice Achievement'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#5D6E62]">
                      {t('verify.recordLabel')}
                    </dt>
                    <dd className="text-sm font-semibold text-[#26362B] mt-1">
                      {data.metrics
                        ? `${data.metrics.classes ?? 0} Classes · ${data.metrics.hours ?? 0} Hours`
                        : 'Verified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#5D6E62]">
                      {t('verify.issuedOnLabel')}
                    </dt>
                    <dd className="text-sm font-semibold text-[#26362B] mt-1">
                      {data.issuedAt
                        ? new Date(data.issuedAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })
                        : '—'}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#B8923A]/35 text-xs text-[#5D6E62]">
                  <div>
                    <p className="font-semibold text-[#26362B]">{data.signerName}</p>
                    <p>{data.signerTitle}</p>
                  </div>

                  <div className="sm:text-right space-y-1">
                    <p className="font-mono font-semibold text-[#26362B]">{data.code}</p>
                    {data.pdfSha256 && (
                      <p className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5D6E62]">
                        <FileCheck2 size={12} />
                        SHA-256: {data.pdfSha256.slice(0, 16)}…
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </article>
          </div>
        )}
      </main>
    </div>
  )
}

export default Verify
