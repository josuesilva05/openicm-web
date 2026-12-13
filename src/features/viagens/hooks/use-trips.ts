import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth'
import { getApiErrorMessage } from '@/lib/api'
import {
  createTripGoPro,
  deleteTripGoPro,
  fetchDealerships,
  fetchTripsGoPro,
  updateTripGoPro,
} from '../api/trip-gopro.api'
import type {
  CreateTripPayload,
  FetchTripsParams,
  UpdateTripPayload,
} from '../types'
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

export function useDealerships(enabled = true) {
  const { user } = useAuth()

  return useQuery({
    queryKey: tripKeys.dealerships(),
    queryFn: () => fetchDealerships(1, 100),
    enabled: Boolean(user) && enabled,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateTrip() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateTripPayload) => createTripGoPro(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() })
      toast.success(`Viagem #${created.id} criada`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao criar a viagem.'))
    },
  })
}

export function useUpdateTrip() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateTripPayload }) =>
      updateTripGoPro(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tripKeys.details() })
      toast.success(`Viagem #${updated.id} atualizada`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao atualizar a viagem.'))
    },
  })
}

export function useDeleteTrip() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => deleteTripGoPro(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() })
      queryClient.invalidateQueries({ queryKey: tripKeys.details() })
      toast.success(`Viagem #${id} excluída`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao excluir a viagem.'))
    },
  })
}
