import { api } from '@/lib/api'
import { buildPaginationParams } from '@/lib/pagination'
import type {
  Detection,
  FetchTripFilesParams,
  FetchTripsParams,
  TripGoPro,
  TripGoProResponse,
  TripIcmDetailSegment,
  TripIcmSegment,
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
