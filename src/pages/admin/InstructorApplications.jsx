import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, CheckCircle2, XCircle, PauseCircle, RotateCcw, Eye } from 'lucide-react'
import { api } from '../../lib/api'

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{label}</p>
      <p className="mt-1 whitespace-pre-line text-sm text-[#233D32]">{value || 'Not provided'}</p>
    </div>
  )
}

export default function InstructorApplications() {
  const [status, setStatus] = useState('ALL')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [detail, setDetail] = useState(null)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['instructor-applications', status, search],
    queryFn: () => api.get(`/api/admin/instructor-applications?status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`),
  })

  async function action(path, message, body, confirmFirst = true) {
    if (confirmFirst && !window.confirm(message)) return
    try {
      await api.post(path, body)
      setNotice('Action completed successfully.')
      await refetch()
    } catch (err) {
      setNotice(err.message)
    }
  }

  const applications = data?.applications || []

  async function openDetail(applicationId) {
    try {
      const result = await api.get(`/api/admin/instructor-applications/${applicationId}`)
      setDetail(result.application)
    } catch (err) {
      setNotice(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 className="font-serif text-3xl font-bold text-[#233D32]">Instructor Applications</h1><p className="mt-1 text-sm text-gray-500">Review, approve, reject, suspend or reinstate instructor accounts.</p></div>
      </div>
      {notice && <div role="status" className="rounded-xl border border-[#E9E2D0] bg-white p-3 text-sm">{notice}</div>}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E9E2D0] bg-white p-4 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" className="w-full rounded-xl border border-[#E9E2D0] py-2 pl-9 pr-3 text-sm" /></div>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-[#E9E2D0] px-3 py-2 text-sm">{['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((value) => <option key={value}>{value}</option>)}</select>
      </div>
      {isLoading && <p className="text-sm text-gray-500">Loading applications...</p>}
      {isError && <p className="text-sm text-red-600">{error.message}</p>}
      {!isLoading && !isError && (
        <div className="overflow-x-auto rounded-2xl border border-[#E9E2D0] bg-white">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[#E9E2D0] bg-[#F8F7F2] text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Applicant</th><th className="px-4 py-3">Experience</th><th className="px-4 py-3">Specialties</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-[#E9E2D0]/70">
              {applications.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-500">No instructor applications found.</td></tr> : applications.map((application) => (
                <tr key={application.id}>
                  <td className="px-4 py-4"><p className="font-semibold">{application.user?.name}</p><p className="text-xs text-gray-500">{application.user?.email}</p></td>
                  <td className="px-4 py-4">{application.yearsExperience ?? '—'} years</td>
                  <td className="px-4 py-4 text-xs">{application.specialties?.join(', ') || '—'}</td>
                  <td className="px-4 py-4"><span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold">{application.approvalStatus}</span></td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-2">
                      <button title="View application" onClick={() => openDetail(application.id)} className="rounded-lg border border-gray-200 p-2 text-gray-700"><Eye className="w-4 h-4" /></button>
                      {application.approvalStatus === 'PENDING' && <>
                        <button title="Approve" onClick={() => action(`/api/admin/instructor-applications/${application.id}/approve`, 'Approve this instructor application?', {})} className="rounded-lg border border-emerald-200 p-2 text-emerald-700"><CheckCircle2 className="w-4 h-4" /></button>
                        <button title="Reject" onClick={() => {
                          if (!window.confirm('Reject this instructor application?')) return
                          const reason = window.prompt('Optional rejection reason', '')
                          if (reason === null) return
                          action(`/api/admin/instructor-applications/${application.id}/reject`, 'Reject this instructor application', { reason }, false)
                        }} className="rounded-lg border border-red-200 p-2 text-red-700"><XCircle className="w-4 h-4" /></button>
                      </>}
                      {application.approvalStatus === 'APPROVED' && <button title="Suspend" onClick={() => action(`/api/admin/instructors/${application.id}/suspend`, 'Suspend this instructor?', {})} className="rounded-lg border border-amber-200 p-2 text-amber-700"><PauseCircle className="w-4 h-4" /></button>}
                      {application.approvalStatus === 'SUSPENDED' && <button title="Reinstate" onClick={() => action(`/api/admin/instructors/${application.id}/reinstate`, 'Reinstate this instructor?', {})} className="rounded-lg border border-emerald-200 p-2 text-emerald-700"><RotateCcw className="w-4 h-4" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Instructor application details">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E9E2D0] pb-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#233D32]">Instructor Application</h2>
                <p className="text-sm text-gray-500">{detail.user?.name} · {detail.user?.email}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="rounded-lg border border-[#E9E2D0] px-3 py-1.5 text-sm">Close</button>
            </div>
            <div className="grid gap-4 py-5 sm:grid-cols-2">
              <Detail label="Status" value={detail.approvalStatus} />
              <Detail label="Years of experience" value={detail.yearsExperience ?? 'Not provided'} />
              <Detail label="Timezone" value={detail.timezone || 'Not provided'} />
              <Detail label="Languages" value={detail.languages?.join(', ') || 'Not provided'} />
              <Detail label="Specialties" value={detail.specialties?.join(', ') || 'Not provided'} />
              <Detail label="Certifications" value={detail.certifications?.join(', ') || 'Not provided'} />
            </div>
            <Detail label="Professional bio" value={detail.bio || 'Not provided'} />
            {detail.socialLinks && <Detail label="Social links" value={Object.entries(detail.socialLinks).map(([key, value]) => `${key}: ${value}`).join('\n')} />}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {detail.photoUrl ? <a href={detail.photoUrl} target="_blank" rel="noreferrer" className="text-sm text-[#6B8F71] underline">View profile photo</a> : <Detail label="Profile photo" value="Not provided" />}
              {detail.introVideoUrl ? <a href={detail.introVideoUrl} target="_blank" rel="noreferrer" className="text-sm text-[#6B8F71] underline">View introductory video</a> : <Detail label="Introductory video" value="Not provided" />}
            </div>
            {detail.approvalStatus === 'PENDING' && (
              <div className="mt-6 flex justify-end gap-2 border-t border-[#E9E2D0] pt-4">
                <button type="button" onClick={() => action(`/api/admin/instructor-applications/${detail.id}/approve`, 'Approve this instructor application?', {})} className="rounded-xl border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-700">Approve</button>
                <button type="button" onClick={() => {
                  if (!window.confirm('Reject this instructor application?')) return
                  const reason = window.prompt('Optional rejection reason', '')
                  if (reason === null) return
                  action(`/api/admin/instructor-applications/${detail.id}/reject`, 'Reject this instructor application', { reason }, false)
                  setDetail(null)
                }} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Reject</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
