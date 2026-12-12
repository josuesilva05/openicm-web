import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth'
import { fetchTripsGoPro } from '../api/trip-gopro.api'
import type { FetchTripsParams } from '../types'
import { tripKeys } from './keys'

export function useTrips(params: FetchTripsParams) {
  const { user } = useAuth()

  return useQuery({
    queryKey: tripKeys.list(user?.uid ?? 'anon', params),
    queryFn: () => fetchTripsGoPro(params),
    enabled: Boolean(user),
    placeholderData: (previousData) => previousData,
  })
}
