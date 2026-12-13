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
  serial?: string | null
  created_at: string
  updated_at: string
  dealership: Dealership | null
}

export interface CreateTripPayload {
  timestamp: string
  starting_city: string
  ending_city: string
  serial: string
  dealership: { id: number }
}

export interface UpdateTripPayload {
  timestamp?: string
  starting_city?: string
  ending_city?: string
  serial?: string
  dealership?: { id: number }
}

export type DealershipsResponse = PaginatedResponse<Dealership>

export type TripGoProMeta = PaginationMeta
export type TripGoProLinks = PaginationLinks
export type TripGoProResponse = PaginatedResponse<TripGoPro>
export type FetchTripsParams = PaginationParams

export interface TripIcmSegment {
  id: number
  segment_index: number
  length_meters: number
  ip: number
  ic: number
  icm: number
  condition: 'Bom' | 'Regular' | 'Ruim' | 'Péssimo' | string
  start_km_name: string
  road_km_name?: string | null
  start_lat?: number | null
  start_lon?: number | null
  panelas_count?: number
  remendos_count?: number
  trincas_count?: number
}

export interface IcmSegmentDetails extends TripIcmSegment {
  frames_id?: number[]
}

export interface TripIcmDetailSegment {
  segment_index: number
  length_meters: number
  start_lat: number
  start_lon: number
  trincas_count: number
  has_trinca?: boolean
  panelas_count: number
  remendos_count: number
  ip: number
  ic: number
  icm: number
  condition: string
  road_km_name?: string | null
  frames_count?: number
  front_frames_count?: number
  image_frame_ids?: number[]
}

export type DetectionDiscipline =
  | 'horizontal'
  | 'vertical'
  | 'pavement'
  | 'icm'
  | 'drainage'
  | 'vegetation'

export interface DetectionFrame {
  id: number
  timestamp_real: string
  lat: number
  lon: number
  file_name: string
  fps: number
  timestamp_relative: number
  created_at: string
  updated_at: string
}

export interface Detection {
  id: number
  discipline: DetectionDiscipline
  sourceTable: string | null
  sourceId: number | null
  frameId: number
  classId: number
  className: string | null
  prob: number
  bbox: string | null
  segmentation: unknown
  geom: { type: 'Point'; coordinates: [number, number] } | null
  area: number | null
  quality: 'BOA' | 'BOM' | 'MEDIA' | 'RUIM' | string | null
  detectionUniqueId?: number | null
  createdAt: string
  updatedAt: string
  frame: DetectionFrame
}

export interface UploadGoproFile {
  id: number
  name_file: string
  path_file: string
  status: string
  hash_file: string
  cam: number | null
  task: string
  output: string
  frames: number
  duplicate: boolean
  created_at: string
  updated_at: string
  tripGopro?: TripGoPro
}

export type UploadGoproResponse = PaginatedResponse<UploadGoproFile>

export interface FetchTripFilesParams {
  tripId: number
  page: number
  limit: number
}
