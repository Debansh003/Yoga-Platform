import { QueryClientProvider } from '@tanstack/react-query'
import { sharedQueryClient } from '../../lib/queryClient'

export function QueryProvider({ children }) {
  return (
    <QueryClientProvider client={sharedQueryClient}>
      {children}
    </QueryClientProvider>
  )
}
