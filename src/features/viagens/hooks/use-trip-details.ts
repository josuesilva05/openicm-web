import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth'
import {
  fetchTripById,
  fetchTripDetections,
  fetchTripFiles,
  fetchTripIcm,
  retryUploadGopro,
} from '../api/trip-gopro.api'
import type { FetchTripFilesParams } from '../types'
import { tripKeys } from './keys'

export function useTrip(tripId: number) {
  const { user } = useAuth()

  return useQuery({
    queryKey: tripKeys.detail(user?.uid ?? 'anon', tripId),
    queryFn: () => fetchTripById(tripId),
    enabled: Boolean(user) && Number.isFinite(tripId) && tripId > 0,
  })
}

export function useTripIcm(tripId: number) {
  const { user } = useAuth()

  return useQuery({
    queryKey: tripKeys.icm(user?.uid ?? 'anon', tripId),
    queryFn: () => fetchTripIcm(tripId),
    enabled: Boolean(user) && Number.isFinite(tripId) && tripId > 0,
  })
}

export function useTripDetections(tripId: number) {
  const { user } = useAuth()

  return useQuery({
    queryKey: tripKeys.detections(user?.uid ?? 'anon', tripId),
    queryFn: () => fetchTripDetections(tripId),
    enabled: Boolean(user) && Number.isFinite(tripId) && tripId > 0,
  })
}

export function useTripFiles(params: FetchTripFilesParams) {
  const { user } = useAuth()

  return useQuery({
    queryKey: tripKeys.files(user?.uid ?? 'anon', params),
    queryFn: () => fetchTripFiles(params),
    enabled: Boolean(user) && Number.isFinite(params.tripId) && params.tripId > 0,
    placeholderData: (previousData) => previousData,
  })
}

export function useRetryUploadFile(tripId: number) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: (fileId: number) => retryUploadGopro(fileId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: tripKeys.detail(user?.uid ?? 'anon', tripId),
      })
    },
  })
}
