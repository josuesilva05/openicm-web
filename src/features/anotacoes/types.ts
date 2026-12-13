import type { PaginatedResponse } from '@/lib/pagination'

export type AnnotationDiscipline =
  | 'vertical'
  | 'horizontal'
  | 'pavement'
  | 'drainage'
  | 'vegetation'
  | 'icm'

export type FramesViewerDetectionType =
  | 'pothole'
  | 'crack'
  | 'patch'
  | 'vegetation'
  | 'drainage'
  | 'vertical'
  | 'horizontal'

export interface VFrameGoproQgis {
  frameId: number
  uploadGoproId: number
  tripGoproId: number
  videoName: string
  videoHash: string
  cameraSide: string
  uploadStatus: string
  frameFileName: string
  timestampReal: string
  timestampRelative: number
  fps: number
  lat: number
  lon: number
  geom: string
  createdAt: string
  updatedAt: string
  totalDetection?: number
}

export type VFramesGoproResponse = PaginatedResponse<VFrameGoproQgis>

export interface FramesSummary {
  tripId: number
  cameraSide: string | null
  total: number
  withDetection: number
  byCamera: Array<{
    cameraSide: string
    total: number
    withDetection: number
  }>
  byDetectionType: Record<FramesViewerDetectionType, number>
  bySegment: Array<{
    icmSegmentId: number | null
    segmentIndex: number | null
    total: number
    withDetection: number
  }>
}

export interface CameraSideParameter {
  camera_side: string
}

export type BBoxTuple = [number, number, number, number]

export interface FrameDetectionItem {
  id: number
  discipline?: AnnotationDiscipline | string
  classId?: number | null
  className?: string | null
  quality?: string | null
  prob?: number | null
  bbox?: BBoxTuple | string | null
  detectionUniqueId?: number | null
}

export interface CreateManualDetectionDto {
  discipline: string
  frame: { id: number }
  classId: number
  className: string
  bbox: string
  user_name_detection: string
}

export interface UpdateDetectionDto {
  discipline?: string
  classId?: number
  className?: string
  bbox?: string
  quality?: string
  user_name_detection?: string
  edited_by?: string
}

export interface FetchFramesParams {
  tripId: number
  page: number
  limit: number
  cameraSide?: string
  hasDetection?: boolean
  detectionType?: FramesViewerDetectionType[]
  sortBy?: string
}

export const ANNOTATION_DISCIPLINES: readonly AnnotationDiscipline[] = [
  'vertical',
  'horizontal',
  'pavement',
  'drainage',
  'vegetation',
] as const

export const DISCIPLINE_META: Record<
  AnnotationDiscipline,
  { label: string; short: string; color: string }
> = {
  vertical: {
    label: 'Sinalização Vertical',
    short: 'Vertical',
    color: '#3b82f6',
  },
  horizontal: {
    label: 'Sinalização Horizontal',
    short: 'Horizontal',
    color: '#8b5cf6',
  },
  pavement: {
    label: 'Pavimento',
    short: 'Pavimento',
    color: '#14b8a6',
  },
  drainage: {
    label: 'Drenagem',
    short: 'Drenagem',
    color: '#06b6d4',
  },
  vegetation: {
    label: 'Vegetação',
    short: 'Vegetação',
    color: '#10b981',
  },
  icm: {
    label: 'Segmento ICM',
    short: 'ICM',
    color: '#f59e0b',
  },
}

export const QUALITY_OPTIONS = [
  { value: 'BOA', label: 'Boa', color: '#10b981' },
  { value: 'MEDIA', label: 'Média', color: '#eab308' },
  { value: 'RUIM', label: 'Ruim', color: '#f43f5e' },
] as const

export const COMMON_CLASSES_BY_DISCIPLINE: Record<
  Exclude<AnnotationDiscipline, 'icm'>,
  string[]
> = {
  vertical: ['placa_regulamentacao', 'placa_advertencia', 'placa_indicacao', 'marco_km'],
  horizontal: ['faixa_central', 'faixa_bordo', 'tachao', 'meio_fio', 'lombada'],
  pavement: ['panela', 'remendo', 'trinca', 'afundamento', 'desgaste'],
  drainage: ['sarjeta', 'bueiro', 'canaleta', 'drenagem_obstruida'],
  vegetation: ['mato_alto', 'arvore_invasora', 'rocada_necessaria'],
}

export function getDisciplineMeta(discipline?: string | null) {
  if (discipline && discipline in DISCIPLINE_META) {
    return DISCIPLINE_META[discipline as AnnotationDiscipline]
  }
  return {
    label: discipline || 'Outra',
    short: discipline || 'Outra',
    color: '#94a3b8',
  }
}

export function normalizeQualityValue(raw?: string | null): string {
  if (!raw) return ''
  const upper = raw.toUpperCase().trim()
  if (upper === 'BOA' || upper === 'BOM') return 'BOA'
  if (upper === 'MEDIA' || upper === 'MÉDIA' || upper === 'MEDIO') return 'MEDIA'
  if (upper === 'RUIM') return 'RUIM'
  return ''
}

export function getQualityLabel(raw?: string | null): {
  label: string
  color: string
} {
  const norm = normalizeQualityValue(raw)
  const found = QUALITY_OPTIONS.find((opt) => opt.value === norm)
  return found
    ? { label: found.label, color: found.color }
    : { label: 'Sem avaliação', color: '#94a3b8' }
}

/**
 * Parses bbox from either "xmin,ymin,xmax,ymax" string or [xmin,ymin,xmax,ymax] tuple.
 * Always normalizes so x1 <= x2 and y1 <= y2.
 */
export function parseBbox(
  raw: BBoxTuple | string | null | undefined
): BBoxTuple | null {
  if (!raw) return null
  let nums: number[] = []
  if (Array.isArray(raw)) {
    nums = raw.map(Number)
  } else if (typeof raw === 'string') {
    const cleaned = raw.replace(/[[\]()\s]+/g, ' ').trim()
    nums = cleaned
      .split(/[, ]+/)
      .filter(Boolean)
      .map(Number)
  }
  if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n))) return null
  const [ax, ay, bx, by] = nums
  const x1 = Math.min(ax, bx)
  const y1 = Math.min(ay, by)
  const x2 = Math.max(ax, bx)
  const y2 = Math.max(ay, by)
  if (x2 - x1 < 1 || y2 - y1 < 1) return null
  return [x1, y1, x2, y2]
}

export function formatBbox(bbox: BBoxTuple): string {
  return bbox.map((v) => Math.round(v)).join(',')
}
