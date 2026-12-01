import { useCallback, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { USER_STATE_QUERY_KEY } from './useUserState'

const DRAFT_KEY = 'zenflow_onboarding_draft'

export const ONBOARDING_CONFIG_KEY = ['onboarding-config']
export const ONBOARDING_DETAILS_KEY = ['onboarding-details']

function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch {
    // ignore storage failures
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    // ignore storage errors
  }
}

export function useOnboarding({ includeLimitations = true, enabled = true } = {}) {
  const queryClient = useQueryClient()
  const [localDraft, setLocalDraft] = useState(readDraft)
  const [staleConflict, setStaleConflict] = useState(false)

  const configQuery = useQuery({
    queryKey: ONBOARDING_CONFIG_KEY,
    queryFn: () => api.get('/api/onboarding/config'),
    staleTime: 10 * 60 * 1000,
    enabled,
  })

  const detailsQuery = useQuery({
    queryKey: [...ONBOARDING_DETAILS_KEY, includeLimitations],
    queryFn: () =>
      api.get(`/api/me/onboarding?includeLimitations=${includeLimitations ? 'true' : 'false'}`),
    enabled,
    retry: 2,
  })

  const version = detailsQuery.data?.version || null

  const updateDraft = useCallback((stepId, payload) => {
    setStaleConflict(false)
    setLocalDraft((previous) => {
      const updated = { ...(previous || {}), [stepId]: payload, updatedAt: Date.now() }
      writeDraft(updated)
      return updated
    })
  }, [])

  const invalidateAll = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: USER_STATE_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ONBOARDING_DETAILS_KEY }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
    ])
  }, [queryClient])

  const completeMutation = useMutation({
    mutationFn: (answers) =>
      api.post(
        '/api/me/onboarding/submit',
        { ...answers, ...(version ? { version } : {}) },
        version ? { headers: { 'If-Match': version } } : {},
      ),
    onSuccess: async () => {
      clearDraft()
      setLocalDraft(null)
      await invalidateAll()
    },
    onError: (error) => {
      if (error?.code === 'STALE_ONBOARDING_WRITE') {
        setStaleConflict(true)
        queryClient.invalidateQueries({ queryKey: ONBOARDING_DETAILS_KEY })
      }
    },
  })

  const skipMutation = useMutation({
    mutationFn: () =>
      api.post(
        '/api/me/onboarding/skip',
        version ? { version } : {},
        version ? { headers: { 'If-Match': version } } : {},
      ),
    onSuccess: async () => {
      clearDraft()
      setLocalDraft(null)
      await invalidateAll()
    },
  })

  const restartMutation = useMutation({
    mutationFn: () => api.post('/api/me/onboarding/restart', {}),
    onSuccess: async () => {
      clearDraft()
      setLocalDraft(null)
      await invalidateAll()
    },
  })

  const dismissChecklistMutation = useMutation({
    mutationFn: () => api.post('/api/me/onboarding/checklist/dismiss', {}),
    onSuccess: invalidateAll,
  })

  const dismissWelcomeMutation = useMutation({
    mutationFn: () => api.post('/api/me/onboarding/welcome/dismiss', {}),
    onSuccess: invalidateAll,
  })

  const eraseLimitationsMutation = useMutation({
    mutationFn: () => api.delete('/api/me/onboarding/limitations'),
    onSuccess: invalidateAll,
  })

  return {
    config: configQuery.data || null,
    details: detailsQuery.data || null,
    localDraft,
    version,
    staleConflict,
    isLoading: configQuery.isLoading || detailsQuery.isLoading,
    isError: configQuery.isError || detailsQuery.isError,
    error: configQuery.error || detailsQuery.error,
    refetch: () => {
      configQuery.refetch()
      detailsQuery.refetch()
    },
    updateDraft,
    completeOnboarding: completeMutation.mutateAsync,
    isCompleting: completeMutation.isPending,
    completeError: completeMutation.error,
    skipOnboarding: skipMutation.mutateAsync,
    isSkipping: skipMutation.isPending,
    restartOnboarding: restartMutation.mutateAsync,
    isRestarting: restartMutation.isPending,
    dismissChecklist: dismissChecklistMutation.mutateAsync,
    dismissWelcome: dismissWelcomeMutation.mutateAsync,
    eraseLimitations: eraseLimitationsMutation.mutateAsync,
  }
}
