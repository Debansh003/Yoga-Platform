import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { supabase } from '../services/supabase'

export const CERTIFICATE_QUERY_KEYS = {
  myCertificates: ['me', 'certificates'],
  myMilestones: ['me', 'milestones'],
  verify: (code) => ['certificates', 'verify', String(code || '').trim().toUpperCase()],
}

export function useMyCertificates() {
  return useQuery({
    queryKey: CERTIFICATE_QUERY_KEYS.myCertificates,
    queryFn: () => api.get('/api/me/certificates'),
    refetchInterval: (query) => {
      const certs = query.state.data?.certificates
      if (!Array.isArray(certs)) return false
      const hasPending = certs.some(
        (c) => c.status === 'ISSUED' && (c.renderStatus === 'PENDING' || c.renderStatus === 'RENDERING'),
      )
      return hasPending ? 4000 : false
    },
  })
}

export function useMyMilestones() {
  return useQuery({
    queryKey: CERTIFICATE_QUERY_KEYS.myMilestones,
    queryFn: () => api.get('/api/me/milestones'),
  })
}

export function useVerifyCertificate(code) {
  const normalized = String(code || '').trim().toUpperCase()
  return useQuery({
    queryKey: CERTIFICATE_QUERY_KEYS.verify(normalized),
    enabled: Boolean(normalized),
    retry: false,
    queryFn: async () => {
      const apiBase = import.meta.env.VITE_API_BASE_URL || ''
      const res = await fetch(`${apiBase}/api/certificates/verify/${encodeURIComponent(normalized)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        const err = new Error(body?.message || body?.error || `Verification failed (${res.status})`)
        err.status = res.status
        err.code = body?.code || body?.status
        err.body = body
        throw err
      }
      return body
    },
  })
}

async function performAuthenticatedDownload(certificate) {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const token = session?.access_token
  const apiBase = import.meta.env.VITE_API_BASE_URL || ''

  const response = await fetch(`${apiBase}/api/me/certificates/${certificate.id}/download`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })

  const contentType = response.headers.get('content-type') || ''

  if (response.status === 202) {
    const body = await response.json().catch(() => ({}))
    const pendingError = new Error(
      body?.error || 'Your certificate PDF is being generated. Please try again in a few seconds.',
    )
    pendingError.code = 'RENDER_PENDING'
    pendingError.status = 202
    throw pendingError
  }

  if (!response.ok) {
    const body = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : {}
    const err = new Error(body?.error || `Unable to download certificate (${response.status})`)
    err.status = response.status
    err.code = body?.code
    throw err
  }

  if (contentType.includes('application/json')) {
    const data = await response.json()
    if (!data?.downloadUrl) {
      throw new Error('Download link unavailable.')
    }
    const anchor = document.createElement('a')
    anchor.href = data.downloadUrl
    anchor.download = data.filename || `zenflow-certificate-${certificate.code}.pdf`
    anchor.rel = 'noopener noreferrer'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    return { mode: 'signed_url', filename: anchor.download }
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const filename = `zenflow-certificate-${certificate.code}.pdf`
  try {
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
  return { mode: 'blob', filename }
}

export function useDownloadCertificate() {
  return useMutation({
    mutationFn: (certificate) => performAuthenticatedDownload(certificate),
  })
}
