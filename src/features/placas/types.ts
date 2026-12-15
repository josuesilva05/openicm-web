import type { PaginatedResponse, PaginationParams } from '@/lib/pagination'

export interface Placa {
  id: number
  attributes?: Record<string, unknown>
  serial: string
  rodovia: string
  km_inicial: string
  km_final: string
  lote: string
  natureza: string | null
  classe: string
  sentido: string
  comprimento: number | string | null
  largura: number | string | null
  espessura: string | null
  faixa: string
  observacoes: string | null
  latitude: number | string | null
  longitude: number | string | null
  geom?: { type?: string; coordinates?: [number, number] } | null
  lado: string
  show_alert?: boolean
  justify?: string | null
  created_at?: string
  updated_at?: string
  devImportPlate?: { id: number | null }
  devDealership?: { id: number | null }
}

export function parsePlacaCoords(
  placa: Pick<Placa, 'latitude' | 'longitude' | 'geom'>
): [number, number] | null {
  const lat = Number(placa.latitude)
  const lon = Number(placa.longitude)
  if (
    placa.latitude != null &&
    placa.longitude != null &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    (lat !== 0 || lon !== 0)
  ) {
    return [lon, lat]
  }
  const coords = placa.geom?.coordinates
  if (
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(coords[0]) &&
    Number.isFinite(coords[1]) &&
    (coords[0] !== 0 || coords[1] !== 0)
  ) {
    return [coords[0], coords[1]]
  }
  return null
}

export type PlacasResponse = PaginatedResponse<Placa>
export type FetchPlacasParams = PaginationParams

export type CreatePlacaPayload = Omit<Placa, 'id'>
export type UpdatePlacaPayload = Partial<Omit<Placa, 'id'>>
