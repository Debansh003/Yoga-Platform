import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'

export const USER_STATE_QUERY_KEY = ['user-state']

export function useUserState(options = {}) {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: USER_STATE_QUERY_KEY,
    queryFn: () => api.get('/api/me/state'),
    staleTime: 30 * 1000,
    retry: (failureCount, error) => {
      if (error?.status === 401 || error?.status === 403) return false
      return failureCount < 2
    },
    ...options,
  })

  const invalidateUserState = useCallback(
    () => queryClient.invalidateQueries({ queryKey: USER_STATE_QUERY_KEY }),
    [queryClient],
  )

  return {
    ...query,
    userState: query.data || null,
    invalidateUserState,
  }
}
