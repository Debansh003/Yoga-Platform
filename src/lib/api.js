import { supabase } from '../services/supabase'

async function getSessionToken() {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  return session?.access_token || null
}

export async function apiRequest(path, options = {}) {
  const { responseType, ...fetchOptions } = options
  const token = await getSessionToken()
  const headers = new Headers(fetchOptions.headers || {})

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const isFormData =
    typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData

  if (fetchOptions.body && !isFormData && !(fetchOptions.body instanceof Blob)) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
  }

  const apiBase = import.meta.env.VITE_API_BASE_URL || ''
  const url = /^https?:\/\//i.test(path) ? path : `${apiBase}${path}`

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  })

  let body
  if (responseType === 'blob') {
    body = await response.blob()
  } else {
    const contentType = response.headers.get('content-type') || ''
    body = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null)
  }

  if (!response.ok) {
    const error = new Error(body?.error || `Request failed (${response.status})`)
    error.status = response.status
    error.code = body?.code
    error.body = body

    if (response.status === 401) {
      try {
        await supabase.auth.signOut({ scope: 'local' })
      } catch {
        // Preserve the original API error.
      }
    }

    throw error
  }

  return body
}

export const api = {
  get: (path, options = {}) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options = {}) =>
    apiRequest(path, {
      ...options,
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  put: (path, body, options = {}) =>
    apiRequest(path, {
      ...options,
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  patch: (path, body, options = {}) =>
    apiRequest(path, {
      ...options,
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  delete: (path, body, options = {}) =>
    apiRequest(path, {
      ...options,
      method: 'DELETE',
      ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    }),
}
