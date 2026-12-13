import { api } from '@/lib/api'
import { buildPaginationParams } from '@/lib/pagination'
import type {
  CreateTripPayload,
  DealershipsResponse,
  Detection,
  FetchTripFilesParams,
  FetchTripsParams,
  IcmSegmentDetails,
  TripGoPro,
  TripGoProResponse,
  TripIcmDetailSegment,
  TripIcmSegment,
  UpdateTripPayload,
  UploadGoproFile,
  UploadGoproResponse,
} from '../types'

export async function fetchTripsGoPro(
  params: FetchTripsParams
): Promise<TripGoProResponse> {
  const searchParams = buildPaginationParams(params, [
    { id: 'created_at', desc: true },
    { id: 'id', desc: true },
  ])
  searchParams.set('relations', 'dealership')

  const { data } = await api.get<TripGoProResponse>('/trip-gopro', {
    params: searchParams,
  })

  return data
}

export async function fetchTripById(id: number): Promise<TripGoPro> {
  const { data } = await api.get<TripGoPro>(`/trip-gopro/${id}`)
  return data
}

export async function fetchTripIcm(tripId: number): Promise<TripIcmSegment[]> {
  const { data } = await api.get<TripIcmSegment[]>(`/icm/trip/${tripId}`)
  return data
}

export async function fetchIcmSegmentById(
  id: number
): Promise<IcmSegmentDetails> {
  const { data } = await api.get<IcmSegmentDetails>(`/icm/${id}`)
  return data
}

export async function recalculateSegmentIcm(
  tripId: number,
  segmentIndex: number,
  prob = 0.5
): Promise<unknown> {
  const { data } = await api.post<unknown>(
    `/icm/trip/${tripId}/segment/${segmentIndex}/calculate-icm`,
    {},
    { params: { prob: String(prob) } }
  )
  return data
}

export async function fetchTripIcmDetail(
  tripId: number,
  segmentMeters = 20
): Promise<TripIcmDetailSegment[]> {
  const { data } = await api.get<TripIcmDetailSegment[]>(
    `/icm/trip/${tripId}/detail`,
    { params: { segment_meters: String(segmentMeters) } }
  )
  return data
}

export async function fetchTripDetections(
  tripId: number
): Promise<Detection[]> {
  const { data } = await api.get<Detection[]>(`/detections-gopro/${tripId}`)
  return data
}

export async function fetchTripFiles({
  tripId,
  page,
  limit,
}: FetchTripFilesParams): Promise<UploadGoproResponse> {
  const { data } = await api.get<UploadGoproResponse>('/upload-gopro', {
    params: {
      page: String(page),
      limit: String(limit),
      'filter.tripGopro.id': `$eq:${tripId}`,
      relations: 'tripGopro',
    },
  })
  return data
}

export async function retryUploadGopro(id: number): Promise<UploadGoproFile> {
  const { data } = await api.post<UploadGoproFile>(
    `/upload-gopro/${id}/retry`,
    {}
  )
  return data
}

interface InitChunkedUploadResponse {
  uploadId: string
  chunkSize: number
  totalParts: number
  totalSize: number
  fileName: string
}

interface CompleteChunkedUploadResponse {
  upload: UploadGoproFile
  path_file: string
  size: number
  sha256: string
}

export async function uploadTripFileChunked(
  file: File,
  tripId: number,
  options?: {
    onProgress?: (percent: number) => void
    maxRetries?: number
  }
): Promise<UploadGoproFile> {
  const maxRetries = options?.maxRetries ?? 3
  const onProgress = options?.onProgress

  const { data: init } = await api.post<InitChunkedUploadResponse>(
    '/upload-gopro/chunked/init',
    {
      tripGoproId: tripId,
      fileName: file.name,
      totalSize: file.size,
    }
  )

  const { uploadId, chunkSize, totalParts } = init
  let uploadedBytes = 0

  for (let index = 0; index < totalParts; index++) {
    const start = index * chunkSize
    const part = file.slice(start, Math.min(start + chunkSize, file.size))

    let lastError: unknown
    let succeeded = false

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await api.put(`/upload-gopro/chunked/${uploadId}/part/${index}`, part, {
          headers: { 'Content-Type': 'application/octet-stream' },
          onUploadProgress: (evt) => {
            if (!onProgress || file.size <= 0) return
            const loaded = Math.min(evt.loaded ?? 0, part.size)
            onProgress(
              Math.min(100, ((uploadedBytes + loaded) / file.size) * 100)
            )
          },
        })
        succeeded = true
        break
      } catch (err) {
        lastError = err
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
        }
      }
    }

    if (!succeeded) {
      throw lastError
    }

    uploadedBytes += part.size
    if (file.size > 0) {
      onProgress?.(Math.min(100, (uploadedBytes / file.size) * 100))
    }
  }

  const { data: complete } = await api.post<CompleteChunkedUploadResponse>(
    `/upload-gopro/chunked/${uploadId}/complete`,
    {}
  )
  onProgress?.(100)
  return complete.upload
}

export async function fetchDealerships(
  page = 1,
  limit = 100
): Promise<DealershipsResponse> {
  const { data } = await api.get<DealershipsResponse>('/dealerships', {
    params: { page: String(page), limit: String(limit) },
  })
  return data
}

export async function createTripGoPro(
  payload: CreateTripPayload
): Promise<TripGoPro> {
  const { data } = await api.post<TripGoPro>('/trip-gopro', payload)
  return data
}

export async function updateTripGoPro(
  id: number,
  payload: UpdateTripPayload
): Promise<TripGoPro> {
  const { data } = await api.patch<TripGoPro>(`/trip-gopro/${id}`, payload)
  return data
}

export async function deleteTripGoPro(id: number): Promise<void> {
  await api.delete(`/trip-gopro/${id}`)
}
