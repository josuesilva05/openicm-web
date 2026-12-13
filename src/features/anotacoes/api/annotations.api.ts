import { api } from '@/lib/api'
import type {
  CameraSideParameter,
  CreateManualDetectionDto,
  FetchFramesParams,
  FrameDetectionItem,
  FramesSummary,
  UpdateDetectionDto,
  VFramesGoproResponse,
} from '../types'

export const FRAMES_PAGE_SIZE = 100

export async function fetchFrameImageBlob(
  frameId: number,
  options?: { detection?: boolean; prob?: number }
): Promise<Blob> {
  const params: Record<string, string | number> = {
    detection: String(options?.detection ?? false),
  }
  if (options?.prob !== undefined) {
    params.prob = options.prob
  }
  const { data } = await api.get<Blob>(`/frames-gopro/${frameId}/image`, {
    params,
    responseType: 'blob',
  })
  return data
}

export async function fetchFramesPage(
  params: FetchFramesParams
): Promise<VFramesGoproResponse> {
  const query: Record<string, string | number | boolean> = {
    tripId: params.tripId,
    page: params.page,
    limit: params.limit,
    sortBy: params.sortBy ?? 'frameId:ASC',
  }
  if (params.cameraSide && params.cameraSide !== 'ALL') {
    query.cameraSide = params.cameraSide
  }
  if (params.hasDetection !== undefined) {
    query.hasDetection = params.hasDetection
  }
  if (params.detectionType?.length) {
    query.detectionType = params.detectionType.join(',')
  }

  const { data } = await api.get<VFramesGoproResponse>('/v-frames-gopro-qgis', {
    params: query,
  })
  return data
}

export async function fetchFramesSummary(
  tripId: number,
  cameraSide?: string
): Promise<FramesSummary> {
  const params: Record<string, string | number> = { tripId }
  if (cameraSide && cameraSide !== 'ALL') {
    params.cameraSide = cameraSide
  }
  const { data } = await api.get<FramesSummary>(
    '/v-frames-gopro-qgis/summary',
    { params }
  )
  return data
}

export async function fetchCameraSides(
  tripId: number
): Promise<CameraSideParameter[]> {
  const { data } = await api.get<CameraSideParameter[]>(
    `/v-frames-gopro-qgis/parameters/${tripId}`
  )
  return data
}

export async function fetchFrameDetections(
  frameId: number,
  options?: { prob?: number }
): Promise<FrameDetectionItem[]> {
  const params: Record<string, number> = {}
  if (options?.prob !== undefined && options.prob > 0) {
    params.prob = options.prob
  }
  const { data } = await api.get<FrameDetectionItem[]>(
    `/frames-gopro/${frameId}/detections`,
    { params }
  )
  return data
}

export async function createManualDetection(
  dto: CreateManualDetectionDto
): Promise<FrameDetectionItem> {
  const { data } = await api.post<FrameDetectionItem>(
    '/detections-gopro/create-manual-detection',
    dto
  )
  return data
}

export async function updateDetection(
  detectionId: number,
  dto: UpdateDetectionDto
): Promise<FrameDetectionItem> {
  const { data } = await api.patch<FrameDetectionItem>(
    `/detections-gopro/${detectionId}`,
    dto
  )
  return data
}

export async function deleteManualDetection(detectionId: number): Promise<void> {
  await api.delete(`/detections-gopro/${detectionId}/manual`)
}
