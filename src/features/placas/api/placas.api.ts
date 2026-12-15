import { api } from '@/lib/api'
import { buildPaginationParams } from '@/lib/pagination'
import type {
  CreatePlacaPayload,
  FetchPlacasParams,
  Placa,
  PlacasResponse,
  UpdatePlacaPayload,
} from '../types'

export async function fetchPlacas(
  params: FetchPlacasParams
): Promise<PlacasResponse> {
  const searchParams = buildPaginationParams(params, [{ id: 'id', desc: true }])
  const { data } = await api.get<PlacasResponse>('/dev-plate', {
    params: searchParams,
  })
  return data
}

export async function fetchPlacaById(id: number): Promise<Placa> {
  const { data } = await api.get<Placa>(`/dev-plate/${id}`)
  return data
}

export async function createPlaca(payload: CreatePlacaPayload): Promise<Placa> {
  const { data } = await api.post<Placa>('/dev-plate', payload)
  return data
}

export async function updatePlaca(
  id: number,
  payload: UpdatePlacaPayload
): Promise<Placa> {
  const { data } = await api.patch<Placa>(`/dev-plate/${id}`, payload)
  return data
}

export async function deletePlaca(id: number): Promise<void> {
  await api.delete(`/dev-plate/${id}`)
}

export interface MatchedPlateFeature {
  type: 'Feature'
  geometry: {
    type: 'Point'
    coordinates: [number, number]
  }
  properties: Record<string, unknown>
}

export interface MatchedPlatesGeoJSON {
  type: 'FeatureCollection'
  features: MatchedPlateFeature[]
}

export async function fetchTripMatchedPlates(
  tripId: number
): Promise<MatchedPlatesGeoJSON> {
  const { data } = await api.get<MatchedPlatesGeoJSON>(
    `/geo/trips/${tripId}/plates`
  )
  return data
}
