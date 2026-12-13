import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api'
import {
  FRAMES_PAGE_SIZE,
  createManualDetection,
  deleteManualDetection,
  fetchCameraSides,
  fetchFrameDetections,
  fetchFrameImageBlob,
  fetchFramesPage,
  fetchFramesSummary,
  updateDetection,
} from '../api/annotations.api'
import type {
  CreateManualDetectionDto,
  FetchFramesParams,
  UpdateDetectionDto,
} from '../types'

export const annotationsKeys = {
  all: ['annotations'] as const,
  cameras: (tripId: number) => [...annotationsKeys.all, 'cameras', tripId] as const,
  summary: (tripId: number, cameraSide: string) =>
    [...annotationsKeys.all, 'summary', tripId, cameraSide] as const,
  frames: (params: FetchFramesParams) =>
    [...annotationsKeys.all, 'frames', params] as const,
  frameDetections: (frameId: number, prob: number) =>
    [...annotationsKeys.all, 'detections', frameId, prob] as const,
  frameImage: (frameId: number, detection = false) =>
    [...annotationsKeys.all, 'image', frameId, detection] as const,
}

export function useFrameImageUrl(
  frameId: number | null,
  detection = false
): {
  imageUrl: string | null
  isLoading: boolean
  isError: boolean
} {
  const query = useQuery({
    queryKey: annotationsKeys.frameImage(frameId ?? 0, detection),
    queryFn: () => fetchFrameImageBlob(frameId!, { detection }),
    enabled: frameId !== null && frameId > 0,
    staleTime: 5 * 60 * 1000,
  })

  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    const blob = query.data
    if (!blob) {
      return
    }
    const url = URL.createObjectURL(blob)
    setObjectUrl(url)
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [query.data])

  return {
    imageUrl: query.data ? objectUrl : null,
    isLoading: query.isLoading,
    isError: query.isError,
  }
}

export function useTripCameraSides(tripId: number) {
  return useQuery({
    queryKey: annotationsKeys.cameras(tripId),
    queryFn: () => fetchCameraSides(tripId),
    enabled: Number.isFinite(tripId) && tripId > 0,
  })
}

export function useFramesSummary(tripId: number, cameraSide = 'ALL') {
  return useQuery({
    queryKey: annotationsKeys.summary(tripId, cameraSide),
    queryFn: () => fetchFramesSummary(tripId, cameraSide),
    enabled: Number.isFinite(tripId) && tripId > 0,
  })
}

export function useFramesPage(params: FetchFramesParams) {
  return useQuery({
    queryKey: annotationsKeys.frames(params),
    queryFn: () =>
      fetchFramesPage({
        ...params,
        limit: params.limit || FRAMES_PAGE_SIZE,
      }),
    enabled: Number.isFinite(params.tripId) && params.tripId > 0,
    placeholderData: (prev) => prev,
  })
}

export function useFrameDetections(frameId: number | null, prob = 0) {
  return useQuery({
    queryKey: annotationsKeys.frameDetections(frameId ?? 0, prob),
    queryFn: () => fetchFrameDetections(frameId!, { prob }),
    enabled: frameId !== null && frameId > 0,
  })
}

export function useCreateManualDetection(frameId: number | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateManualDetectionDto) => createManualDetection(dto),
    onSuccess: () => {
      if (frameId) {
        queryClient.invalidateQueries({
          queryKey: [...annotationsKeys.all, 'detections', frameId],
        })
      }
      toast.success('Anotação criada')
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao criar anotação manual.'))
    },
  })
}

export function useUpdateDetection(frameId: number | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateDetectionDto }) =>
      updateDetection(id, dto),
    onSuccess: () => {
      if (frameId) {
        queryClient.invalidateQueries({
          queryKey: [...annotationsKeys.all, 'detections', frameId],
        })
      }
      toast.success('Anotação atualizada')
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Erro ao atualizar anotação.'))
    },
  })
}

export function useDeleteManualDetection(frameId: number | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (detectionId: number) => deleteManualDetection(detectionId),
    onSuccess: () => {
      if (frameId) {
        queryClient.invalidateQueries({
          queryKey: [...annotationsKeys.all, 'detections', frameId],
        })
      }
      toast.success('Anotação excluída')
    },
    onError: (err) => {
      toast.error(
        getApiErrorMessage(
          err,
          'Erro ao excluir anotação. Somente anotações manuais podem ser excluídas.'
        )
      )
    },
  })
}
