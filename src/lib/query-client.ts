import { QueryClient } from '@tanstack/react-query'
import { AxiosError } from 'axios'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: (failureCount, error) => {
        const status = error instanceof AxiosError ? error.response?.status : undefined
        // Erros 4xx (exceto 408/429) não se resolvem com nova tentativa.
        if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
          return false
        }
        return failureCount < 1
      },
    },
  },
})
