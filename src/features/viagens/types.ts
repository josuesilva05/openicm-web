import type {
  PaginatedResponse,
  PaginationLinks,
  PaginationMeta,
  PaginationParams,
} from '@/lib/pagination'

export interface Dealership {
  id: number
  name: string
  state: string
  date_start: string
  date_end: string
  weight_vegetation: number | null
  weight_pothole: number | null
  weight_crack: number | null
  weight_horizontal_signaling: number | null
  weight_vertical_signaling: number | null
  thumbnail: string | null
  favicon: string | null
}

export interface TripGoPro {
  id: number
  timestamp: string
  starting_city: string
  ending_city: string
  created_at: string
  updated_at: string
  dealership: Dealership | null
}

export type TripGoProMeta = PaginationMeta
export type TripGoProLinks = PaginationLinks
export type TripGoProResponse = PaginatedResponse<TripGoPro>
export type FetchTripsParams = PaginationParams
