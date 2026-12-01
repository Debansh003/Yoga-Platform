import { useCallback, useEffect, useState } from 'react'
import { apiRequest as centralizedApiRequest } from '../../../lib/api'

export async function apiRequest(path, options = {}) {
  return centralizedApiRequest(path, options)
}

export function useApiData(path, initialValue = []) {
  const [data, setData] = useState(initialValue)
  const [loading, setLoading] = useState(Boolean(path))
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const reload = useCallback(async () => {
    if (!path) return
    setLoading(true)
    setError('')
    try {
      setData(await apiRequest(path))
    } catch (err) {
      setError(err.message || 'Unable to load data')
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => {
    if (!path) return undefined
    let active = true
    Promise.resolve().then(async () => {
      if (!active) return
      setLoading(true)
      setError('')
      try {
        const result = await apiRequest(path)
        if (active) setData(result)
      } catch (err) {
        if (active) setError(err.message || 'Unable to load data')
      } finally {
        if (active) setLoading(false)
      }
    })
    return () => {
      active = false
    }
  }, [path, refreshTick])

  const triggerReload = useCallback(() => {
    setRefreshTick((tick) => tick + 1)
  }, [])

  return { data, setData, loading, error, reload: path ? reload : triggerReload }
}

export function useApiAction() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const run = async (path, options = {}, successMessage = 'Saved successfully.') => {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const result = await apiRequest(path, options)
      setSuccess(successMessage)
      return result
    } catch (err) {
      setError(err.message || 'The action could not be completed.')
      return null
    } finally {
      setLoading(false)
    }
  }

  return { run, loading, error, success, setError, setSuccess }
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatCurrencyInr(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value))
}
