import * as XLSX from 'xlsx'
import type { TripIcmDetailSegment, TripIcmSegment } from '../types'

function frameImageUrl(frameId: number): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/admin/gopro/frame/${frameId}`
}

export function exportKmReport(
  tripId: number,
  icmSegments: TripIcmSegment[],
  useRoadKm: boolean
): void {
  const segments = [...icmSegments].sort(
    (a, b) => a.segment_index - b.segment_index
  )
  if (!segments.length) return

  const rows = segments.map((segment) => ({
    KM: useRoadKm
      ? segment.road_km_name ||
        segment.start_km_name ||
        `Segmento ${segment.segment_index}`
      : segment.start_km_name || `Segmento ${segment.segment_index}`,
    Segmento: segment.segment_index,
    'Extensão (km)':
      segment.length_meters != null
        ? Math.round((segment.length_meters / 1000) * 100) / 100
        : '',
    '% Área trincada': segment.trincas_count ?? 0,
    'Panelas (qtd)': segment.panelas_count ?? 0,
    'Remendos (qtd)': segment.remendos_count ?? 0,
    IP: segment.ip ?? '',
    IC: segment.ic ?? '',
    ICM: segment.icm ?? '',
    Condição: segment.condition ?? '',
    Latitude: segment.start_lat ?? '',
    Longitude: segment.start_lon ?? '',
  }))

  const worksheet = XLSX.utils.json_to_sheet(rows)
  worksheet['!cols'] = [
    { wch: 18 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 13 },
    { wch: 14 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
  ]
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'ICM por km')
  XLSX.writeFile(workbook, `relatorio-viagem-${tripId}-km.xlsx`)
}

export function writeDetailReportSheet(
  tripId: number,
  segments: TripIcmDetailSegment[],
  segmentMeters: number,
  useRoadKm: boolean
): void {
  if (!segments.length) return

  const maxImagesCap = Math.min(Math.ceil(segmentMeters / 5) + 2, 24)
  const maxImages = Math.min(
    maxImagesCap,
    Math.max(0, ...segments.map((s) => s.image_frame_ids?.length ?? 0))
  )
  const imageHeaders = Array.from(
    { length: maxImages },
    (_, i) => `Imagem ${i + 1}`
  )

  const rows = segments.map((segment) => {
    const row: Record<string, string | number> = {
      KM:
        useRoadKm && segment.road_km_name
          ? segment.road_km_name
          : `Segmento ${segment.segment_index}`,
      Segmento: segment.segment_index,
      'Extensão (m)': segment.length_meters,
      '% Área trincada': segment.trincas_count ?? 0,
      Trincamento: segment.has_trinca ? 'X' : '',
      'Panelas (qtd)': segment.panelas_count ?? 0,
      'Remendos (qtd)': segment.remendos_count ?? 0,
      IP: segment.ip ?? '',
      IC: segment.ic ?? '',
      ICM: segment.icm ?? '',
      Condição: segment.condition ?? '',
      Latitude: segment.start_lat,
      Longitude: segment.start_lon,
    }
    const ids = segment.image_frame_ids ?? []
    imageHeaders.forEach((header, i) => {
      row[header] = ids[i] != null ? frameImageUrl(ids[i]) : ''
    })
    return row
  })

  const worksheet = XLSX.utils.json_to_sheet(rows)

  if (maxImages > 0) {
    const firstImageCol = Object.keys(rows[0]).indexOf(imageHeaders[0])
    segments.forEach((segment, r) => {
      const ids = segment.image_frame_ids ?? []
      ids.slice(0, maxImages).forEach((id, i) => {
        const address = XLSX.utils.encode_cell({
          r: r + 1,
          c: firstImageCol + i,
        })
        const cell = worksheet[address]
        if (cell) {
          cell.l = { Target: frameImageUrl(id), Tooltip: 'Abrir imagem' }
        }
      })
    })
  }

  worksheet['!cols'] = [
    { wch: 18 },
    { wch: 10 },
    { wch: 13 },
    { wch: 16 },
    { wch: 12 },
    { wch: 13 },
    { wch: 14 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    ...imageHeaders.map(() => ({ wch: 60 })),
  ]
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    `Detalhado ${segmentMeters} m`
  )
  XLSX.writeFile(workbook, `relatorio-viagem-${tripId}-${segmentMeters}m.xlsx`)
}
