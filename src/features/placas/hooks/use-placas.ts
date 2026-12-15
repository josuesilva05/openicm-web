import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth'
import { getApiErrorMessage } from '@/lib/api'
import {
  createPlaca,
  deletePlaca,
  fetchPlacas,
  fetchTripMatchedPlates,
  updatePlaca,
} from '../api/placas.api'
import type {
  CreatePlacaPayload,
  FetchPlacasParams,
  UpdatePlacaPayload,
} from '../types'
import { placaKeys } from './keys'

export function usePlacas(params: FetchPlacasParams) {
  const { user } = useAuth()

  return useQuery({
    queryKey: placaKeys.list(params),
    queryFn: () => fetchPlacas(params),
    enabled: Boolean(user),
    placeholderData: (previousData) => previousData,
  })
}

export function useCreatePlaca() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreatePlacaPayload) => createPlaca(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: placaKeys.lists() })
      toast.success(`Placa ${created.serial || `#${created.id}`} cadastrada`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao cadastrar a placa.'))
    },
  })
}

export function useUpdatePlaca() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdatePlacaPayload }) =>
      updatePlaca(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: placaKeys.lists() })
      toast.success(`Placa ${updated.serial || `#${updated.id}`} atualizada`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao atualizar a placa.'))
    },
  })
}

export function useDeletePlaca() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => deletePlaca(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: placaKeys.lists() })
      toast.success(`Placa #${id} excluída`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao excluir a placa.'))
    },
  })
}

export function useTripMatchedPlates(tripId: number | null) {
  const { user } = useAuth()

  return useQuery({
    queryKey: [...placaKeys.all, 'matched', tripId],
    queryFn: () => fetchTripMatchedPlates(tripId!),
    enabled: Boolean(user) && tripId !== null && tripId > 0,
  })
}
