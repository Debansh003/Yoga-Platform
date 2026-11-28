
import { useState } from 'react'
import {
  Award,
  Sparkles,
  X,
  ExternalLink,
  Copy,
  Download,
  ShieldCheck,
} from 'lucide-react'

function Certificates() {
  const [previewCert, setPreviewCert] = useState(null)
  const [copied, setCopied] = useState(false)

  // Real certificates will be fetched from the backend.
  const certificates = []
  const milestone = null

  const current = milestone?.current ?? 0
  const target = milestone?.target ?? 10
  const progress = Math.min((current / target) * 100, 100)

  async function copyVerificationLink(cert) {
    const url = `${window.location.origin}/verify/${cert.code}`

    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      alert('Unable to copy the verification link.')
    }
  }

  function shareOnLinkedIn(cert) {
    const verificationUrl =
      `${window.location.origin}/verify/${cert.code}`

    const url =
      `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME` +
      `&name=${encodeURIComponent(cert.title)}` +
      `&organizationName=ZenFlow%20Yoga%20Platform` +
      `&certUrl=${encodeURIComponent(verificationUrl)}`

    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function downloadCertificate() {
    window.print()
  }

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div>
        <p className="text-xs font-bold tracking-[0.2em] text-[#78947a]">
          YOUR ACHIEVEMENTS
        </p>

        <h1 className="text-3xl font-bold text-[#354d39] mt-2">
          Certificates & Diplomas
        </h1>

        <p className="text-sm text-gray-500 mt-2 max-w-2xl">
          Earn official certifications as you progress through
          practice milestones. Share verifiable credentials on
          LinkedIn or download printable diplomas.
        </p>
      </div>

      {/* Milestone roadmap */}
      <section className="bg-white border border-[#e6ebe3] rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-7">
          <div className="bg-[#f8f1df] text-[#b38b3d] p-3 rounded-xl">
            <Sparkles size={21} />
          </div>

          <div>
            <h2 className="font-bold text-lg text-[#354d39]">
              Upcoming Milestone Roadmap
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Track your progress towards your next achievement.
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 text-sm mb-3">
            <span className="font-semibold text-[#354d39]">
              {milestone?.name || 'Next practice milestone'}
            </span>

            <span className="text-[#58765b] font-semibold">
              {milestone ? `${current} / ${target} Sessions` : '—'}
            </span>
          </div>

          <div className="w-full h-3 bg-[#edf3e9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#78947a] rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

          <p className="text-xs text-gray-400 mt-3">
            {milestone
              ? `${Math.round(progress)}% completed`
              : 'Your milestone progress will appear when attendance data is connected.'}
          </p>
        </div>
      </section>

      {/* Certificates gallery */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-[#354d39]">
              Earned Certificates
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Your verified yoga achievements.
            </p>
          </div>

          <span className="text-sm font-semibold text-[#58765b]">
            {certificates.length} earned
          </span>
        </div>

        {certificates.length === 0 ? (
          <div className="bg-white border border-[#e6ebe3] rounded-3xl px-6 py-14 text-center">
            <div className="w-16 h-16 mx-auto bg-[#f8f1df] text-[#b38b3d] rounded-2xl flex items-center justify-center">
              <Award size={30} />
            </div>

            <h3 className="font-bold text-[#354d39] mt-5">
              Your certificate journey starts here
            </h3>

            <p className="text-sm text-gray-500 max-w-md mx-auto mt-2">
              Complete practice milestones to earn certificates.
              Your issued diplomas will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {certificates.map((cert) => (
              <article
                key={cert.id}
                className="bg-white border border-[#e6ebe3] rounded-3xl p-6 space-y-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="bg-[#f8f1df] text-[#b38b3d] p-3 rounded-xl">
                    <Award size={25} />
                  </div>

                  <span className="text-[10px] font-bold bg-[#edf3e9] text-[#58765b] px-3 py-1 rounded-full">
                    {cert.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-[#354d39]">
                    {cert.title}
                  </h3>

                  <p className="text-xs text-gray-500 mt-2">
                    Issued on {new Date(cert.issuedAt).toLocaleDateString()}
                  </p>

                  <p className="text-xs text-gray-500 mt-1">
                    Certified by {cert.signer}
                  </p>

                  <p className="text-[11px] font-mono text-gray-400 mt-2">
                    ID: {cert.code}
                  </p>
                </div>

                <div className="border-t border-[#edf0eb] pt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => setPreviewCert(cert)}
                    className="px-3 py-2 rounded-xl border text-xs font-semibold text-[#354d39]"
                  >
                    View Diploma
                  </button>

                  <button
                    onClick={() => shareOnLinkedIn(cert)}
                    className="px-3 py-2 rounded-xl bg-[#58765b] text-white text-xs font-semibold"
                  >
                    Add to LinkedIn
                  </button>

                  <button
                    onClick={() => copyVerificationLink(cert)}
                    className="px-3 py-2 rounded-xl border text-xs font-semibold text-[#354d39] flex items-center gap-1"
                  >
                    <Copy size={13} />
                    {copied ? 'Copied!' : 'Copy Verify Link'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Diploma preview */}
      {previewCert && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#fffdf7] rounded-3xl border-4 border-[#e6ebe3] p-8 md:p-12 text-center relative"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              onClick={() => setPreviewCert(null)}
              className="absolute top-4 right-4 p-2 text-gray-500 hover:text-gray-900"
              aria-label="Close diploma preview"
            >
              <X size={20} />
            </button>

            <Award size={42} className="mx-auto text-[#b38b3d]" />

            <p className="text-xs uppercase tracking-widest text-[#58765b] font-bold mt-5">
              ZenFlow Yoga Academy
            </p>

            <h2 className="text-3xl font-bold text-[#354d39] mt-3">
              Certificate of Completion
            </h2>

            <p className="text-sm text-gray-500 mt-6 max-w-md mx-auto">
              This certifies that the recipient has successfully
              completed the following practice milestone:
            </p>

            <h3 className="text-xl font-bold text-[#58765b] mt-5">
              {previewCert.title}
            </h3>

            <div className="border-t border-[#e6ebe3] mt-8 pt-6 flex flex-col sm:flex-row justify-between gap-5 text-left">
              <div>
                <p className="font-bold text-[#354d39]">
                  {previewCert.signer}
                </p>
                <p className="text-xs text-gray-500">
                  Certifying Instructor
                </p>
              </div>

              <div className="sm:text-right">
                <p className="font-mono text-xs text-gray-500">
                  {previewCert.code}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Certificate ID
                </p>
              </div>
            </div>

            <button
              onClick={downloadCertificate}
              className="mt-8 inline-flex items-center gap-2 bg-[#58765b] text-white px-5 py-3 rounded-xl text-sm font-semibold"
            >
              <Download size={16} />
              Print / Save Diploma
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-gray-400 mt-5">
              <ShieldCheck size={14} />
              Verification depends on the certificate service.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Certificates
