import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  StyleSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  AlertCircle,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Badge } from '@/components/reui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import type {
  Detection,
  DetectionDiscipline,
  TripIcmSegment,
} from '../types'

maplibregl.setWorkerUrl(maplibreWorkerUrl)

interface TripMapSectionProps {
  segments: TripIcmSegment[]
  detections: Detection[]
  isLoading: boolean
  isError: boolean
  error: unknown
  useRoadKm: boolean
  onRetry: () => void
}

type LayerMode = 'icm' | 'detections'
type BasemapMode = 'map' | 'satellite'
type ConditionKey = 'Bom' | 'Regular' | 'Ruim' | 'Péssimo'
type QualityKey = 'Boa' | 'Média' | 'Ruim' | 'Sem avaliação'

const CONDITION_ORDER: ConditionKey[] = ['Bom', 'Regular', 'Ruim', 'Péssimo']

const CONDITION_META: Record<
  ConditionKey,
  { color: string; range: string }
> = {
  Bom: { color: '#10b981', range: '< 30' },
  Regular: { color: '#eab308', range: '30–50' },
  Ruim: { color: '#f97316', range: '50–70' },
  Péssimo: { color: '#f43f5e', range: '≥ 70' },
}

const DISCIPLINE_ORDER: DetectionDiscipline[] = [
  'vertical',
  'horizontal',
  'pavement',
]

const DISCIPLINE_META: Record<
  DetectionDiscipline,
  { label: string; color: string }
> = {
  vertical: { label: 'Sinalização Vertical', color: '#3b82f6' },
  horizontal: { label: 'Sinalização Horizontal', color: '#8b5cf6' },
  pavement: { label: 'Pavimento', color: '#14b8a6' },
  icm: { label: 'Segmentos ICM', color: '#f59e0b' },
  drainage: { label: 'Drenagem', color: '#06b6d4' },
  vegetation: { label: 'Vegetação', color: '#10b981' },
}

const QUALITY_ORDER: QualityKey[] = ['Boa', 'Média', 'Ruim', 'Sem avaliação']

const QUALITY_COLORS: Record<QualityKey, string> = {
  Boa: '#10b981',
  Média: '#f59e0b',
  Ruim: '#f43f5e',
  'Sem avaliação': '#94a3b8',
}

const PROB_PRESETS = [0, 50, 75, 90] as const
const ICM_MIN_PRESETS = [0, 30, 50, 70] as const

function normalizeQuality(raw: string | null | undefined): QualityKey {
  if (!raw) return 'Sem avaliação'
  const upper = raw.toUpperCase().trim()
  if (upper === 'BOA' || upper === 'BOM' || upper === 'BOAS') return 'Boa'
  if (
    upper === 'MEDIA' ||
    upper === 'MÉDIA' ||
    upper === 'MEDIO' ||
    upper === 'MÉDIO'
  ) {
    return 'Média'
  }
  if (upper === 'RUIM' || upper === 'RUINS') return 'Ruim'
  return 'Sem avaliação'
}

function getConditionKey(icm: number): ConditionKey {
  if (icm < 30) return 'Bom'
  if (icm <= 50) return 'Regular'
  if (icm < 70) return 'Ruim'
  return 'Péssimo'
}

function resolveMapStyle(basemap: BasemapMode): string | StyleSpecification {
  if (basemap === 'satellite') {
    return {
      version: 8,
      sources: {
        basemap: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: 'Tiles &copy; Esri',
        },
      },
      layers: [
        {
          id: 'basemap-layer',
          type: 'raster',
          source: 'basemap',
        },
      ],
    }
  }

  return 'https://tiles.openfreemap.org/styles/liberty'
}

function isValidCoord(lat: unknown, lon: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  )
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

type PointFeatureCollection = {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    geometry: {
      type: 'Point'
      coordinates: [number, number]
    }
    properties: Record<string, string | number>
  }>
}

const ICM_POINTS_SOURCE = 'trip-icm-points'
const DETECTIONS_SOURCE = 'trip-detections'

function createInitialRecord<K extends string>(
  keys: readonly K[],
  value: boolean
): Record<K, boolean> {
  return Object.fromEntries(keys.map((k) => [k, value])) as Record<K, boolean>
}

export function TripMapSection({
  segments,
  detections,
  isLoading,
  isError,
  error,
  useRoadKm,
  onRetry,
}: TripMapSectionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const initialBasemapRef = useRef<BasemapMode>('map')

  const [basemap, setBasemap] = useState<BasemapMode>('map')

  // ICM filters
  const [conditionFilters, setConditionFilters] = useState<
    Record<ConditionKey, boolean>
  >(() => createInitialRecord(CONDITION_ORDER, true))
  const [minIcmThreshold, setMinIcmThreshold] = useState(0)

  // Detection filters (adapted from frontend-rdt detection-map)
  const [disciplineFilters, setDisciplineFilters] = useState<
    Record<DetectionDiscipline, boolean>
  >(() => createInitialRecord(DISCIPLINE_ORDER, true) as Record<DetectionDiscipline, boolean>)
  const [qualityFilters, setQualityFilters] = useState<
    Record<QualityKey, boolean>
  >(() => createInitialRecord(QUALITY_ORDER, true))
  const [probThreshold, setProbThreshold] = useState(0)
  const [classSearchQuery, setClassSearchQuery] = useState('')
  const [excludedClasses, setExcludedClasses] = useState<Set<string>>(
    () => new Set()
  )

  const validSegments = useMemo(
    () => segments.filter((s) => isValidCoord(s.start_lat, s.start_lon)),
    [segments]
  )

  const validDetections = useMemo(() => {
    const items: Array<{
      det: Detection
      lat: number
      lon: number
      quality: QualityKey
      className: string
      probPct: number
    }> = []
    for (const det of detections) {
      const lat = det.frame?.lat ?? det.geom?.coordinates?.[1]
      const lon = det.frame?.lon ?? det.geom?.coordinates?.[0]
      if (isValidCoord(lat, lon)) {
        items.push({
          det,
          lat,
          lon,
          quality: normalizeQuality(det.quality),
          className: det.className?.trim() || 'Sem classe',
          probPct: Math.round((det.prob ?? 0) * 100),
        })
      }
    }
    return items
  }, [detections])

  // Counts for filter panel
  const icmConditionCounts = useMemo(() => {
    const counts: Record<ConditionKey, number> = {
      Bom: 0,
      Regular: 0,
      Ruim: 0,
      Péssimo: 0,
    }
    for (const s of validSegments) {
      counts[getConditionKey(s.icm ?? 0)] += 1
    }
    return counts
  }, [validSegments])

  const detectionCounts = useMemo(() => {
    const disciplines: Record<string, number> = {}
    const qualities: Record<QualityKey, number> = {
      Boa: 0,
      Média: 0,
      Ruim: 0,
      'Sem avaliação': 0,
    }
    const classes = new Map<
      string,
      { name: string; count: number; discipline: DetectionDiscipline }
    >()

    for (const item of validDetections) {
      disciplines[item.det.discipline] =
        (disciplines[item.det.discipline] ?? 0) + 1
      qualities[item.quality] += 1
      const existing = classes.get(item.className)
      if (existing) {
        existing.count += 1
      } else {
        classes.set(item.className, {
          name: item.className,
          count: 1,
          discipline: item.det.discipline,
        })
      }
    }

    const sortedClasses = Array.from(classes.values()).sort(
      (a, b) => b.count - a.count
    )

    return { disciplines, qualities, classes: sortedClasses }
  }, [validDetections])

  const filteredClassOptions = useMemo(() => {
    const q = classSearchQuery.trim().toLowerCase()
    if (!q) return detectionCounts.classes
    return detectionCounts.classes.filter((cls) =>
      cls.name.toLowerCase().includes(q)
    )
  }, [detectionCounts.classes, classSearchQuery])

  const defaultMode: LayerMode =
    validSegments.length > 0 ? 'icm' : 'detections'
  const [layerMode, setLayerMode] = useState<LayerMode>(defaultMode)
  const activeMode: LayerMode =
    layerMode === 'icm' &&
    validSegments.length === 0 &&
    validDetections.length > 0
      ? 'detections'
      : layerMode === 'detections' &&
          validDetections.length === 0 &&
          validSegments.length > 0
        ? 'icm'
        : layerMode

  // Filtered datasets
  const filteredSegments = useMemo(
    () =>
      validSegments.filter((s) => {
        const icm = s.icm ?? 0
        if (icm < minIcmThreshold) return false
        return conditionFilters[getConditionKey(icm)]
      }),
    [validSegments, conditionFilters, minIcmThreshold]
  )

  const filteredDetections = useMemo(
    () =>
      validDetections.filter((item) => {
        if (!disciplineFilters[item.det.discipline]) return false
        if (!qualityFilters[item.quality]) return false
        if (item.probPct < probThreshold) return false
        if (excludedClasses.has(item.className)) return false
        return true
      }),
    [
      validDetections,
      disciplineFilters,
      qualityFilters,
      probThreshold,
      excludedClasses,
    ]
  )

  // Active filter counts for badge & clear button
  const activeIcmFilterCount = useMemo(() => {
    let count = 0
    if (CONDITION_ORDER.some((k) => !conditionFilters[k])) count += 1
    if (minIcmThreshold > 0) count += 1
    return count
  }, [conditionFilters, minIcmThreshold])

  const activeDetectionFilterCount = useMemo(() => {
    let count = 0
    if (DISCIPLINE_ORDER.some((k) => !disciplineFilters[k])) count += 1
    if (QUALITY_ORDER.some((k) => !qualityFilters[k])) count += 1
    if (probThreshold > 0) count += 1
    if (excludedClasses.size > 0) count += 1
    return count
  }, [disciplineFilters, qualityFilters, probThreshold, excludedClasses])

  const activeFilterCount =
    activeMode === 'icm' ? activeIcmFilterCount : activeDetectionFilterCount

  const resetActiveFilters = useCallback(() => {
    if (activeMode === 'icm') {
      setConditionFilters(createInitialRecord(CONDITION_ORDER, true))
      setMinIcmThreshold(0)
    } else {
      setDisciplineFilters(
        createInitialRecord(DISCIPLINE_ORDER, true) as Record<
          DetectionDiscipline,
          boolean
        >
      )
      setQualityFilters(createInitialRecord(QUALITY_ORDER, true))
      setProbThreshold(0)
      setClassSearchQuery('')
      setExcludedClasses(new Set())
    }
  }, [activeMode])

  const toggleClassFilter = useCallback((name: string) => {
    setExcludedClasses((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }, [])

  const setAllClassesSelected = useCallback(
    (selected: boolean) => {
      if (selected) {
        setExcludedClasses(new Set())
      } else {
        setExcludedClasses(new Set(detectionCounts.classes.map((c) => c.name)))
      }
    },
    [detectionCounts.classes]
  )

  const bounds = useMemo(() => {
    let minLon = Infinity
    let minLat = Infinity
    let maxLon = -Infinity
    let maxLat = -Infinity

    const source =
      activeMode === 'icm'
        ? (filteredSegments.length > 0 ? filteredSegments : validSegments).map(
            (s) => [s.start_lon!, s.start_lat!] as const
          )
        : (filteredDetections.length > 0
            ? filteredDetections
            : validDetections
          ).map((d) => [d.lon, d.lat] as const)

    for (const [lon, lat] of source) {
      if (lon < minLon) minLon = lon
      if (lat < minLat) minLat = lat
      if (lon > maxLon) maxLon = lon
      if (lat > maxLat) maxLat = lat
    }

    if (!Number.isFinite(minLon)) return null
    return new maplibregl.LngLatBounds([minLon, minLat], [maxLon, maxLat])
  }, [
    activeMode,
    filteredSegments,
    validSegments,
    filteredDetections,
    validDetections,
  ])

  const icmGeoJson = useMemo<PointFeatureCollection>(() => {
    return {
      type: 'FeatureCollection',
      features: filteredSegments.map((s) => {
        const icm = Number((s.icm ?? 0).toFixed(1))
        const condition = getConditionKey(icm)
        const label =
          useRoadKm && s.road_km_name
            ? s.road_km_name
            : s.start_km_name || `Seg. ${s.segment_index}`
        return {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [s.start_lon!, s.start_lat!],
          },
          properties: {
            label,
            segmentIndex: s.segment_index,
            icm,
            ip: Number((s.ip ?? 0).toFixed(1)),
            ic: Number((s.ic ?? 0).toFixed(1)),
            condition,
            color: CONDITION_META[condition].color,
            panelas: s.panelas_count ?? 0,
            remendos: s.remendos_count ?? 0,
            trincas: s.trincas_count ?? 0,
            lat: s.start_lat!.toFixed(5),
            lon: s.start_lon!.toFixed(5),
          },
        }
      }),
    }
  }, [filteredSegments, useRoadKm])

  const detectionsGeoJson = useMemo<PointFeatureCollection>(() => {
    return {
      type: 'FeatureCollection',
      features: filteredDetections.map((item) => {
        const meta = DISCIPLINE_META[item.det.discipline] ?? {
          label: item.det.discipline,
          color: '#38bdf8',
        }
        return {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [item.lon, item.lat],
          },
          properties: {
            id: item.det.id,
            className: item.className,
            discipline: meta.label,
            color: meta.color,
            prob: item.probPct,
            quality: item.quality,
            qualityColor: QUALITY_COLORS[item.quality],
            lat: item.lat.toFixed(5),
            lon: item.lon.toFixed(5),
          },
        }
      }),
    }
  }, [filteredDetections])

  const fitToBounds = useCallback(() => {
    const map = mapRef.current
    if (!map || !bounds) return
    map.fitBounds(bounds, {
      padding: 48,
      maxZoom: 15,
      duration: 450,
    })
  }, [bounds])

  const syncDataLayers = useCallback(
    (map: MapLibreMap) => {
      if (!map.isStyleLoaded()) return

      if (popupRef.current && !map.getLayer('icm-points-layer')) {
        popupRef.current.remove()
      }

      // ICM segment points
      if (!map.getSource(ICM_POINTS_SOURCE)) {
        map.addSource(ICM_POINTS_SOURCE, {
          type: 'geojson',
          data: icmGeoJson,
        })
      } else {
        ;(map.getSource(ICM_POINTS_SOURCE) as GeoJSONSource).setData(icmGeoJson)
      }

      if (!map.getLayer('icm-points-layer')) {
        map.addLayer({
          id: 'icm-points-layer',
          type: 'circle',
          source: ICM_POINTS_SOURCE,
          paint: {
            'circle-color': ['get', 'color'],
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6,
              3,
              10,
              5,
              14,
              7,
            ],
            'circle-stroke-width': 1.25,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.92,
          },
        })
      }

      // Clustered detections source
      if (!map.getSource(DETECTIONS_SOURCE)) {
        map.addSource(DETECTIONS_SOURCE, {
          type: 'geojson',
          data: detectionsGeoJson,
          cluster: true,
          clusterMaxZoom: 15,
          clusterRadius: 48,
        })
      } else {
        ;(map.getSource(DETECTIONS_SOURCE) as GeoJSONSource).setData(
          detectionsGeoJson
        )
      }

      if (!map.getLayer('detections-clusters')) {
        map.addLayer({
          id: 'detections-clusters',
          type: 'circle',
          source: DETECTIONS_SOURCE,
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': [
              'step',
              ['get', 'point_count'],
              '#38bdf8',
              100,
              '#232c77',
              1000,
              '#f97316',
            ],
            'circle-radius': [
              'step',
              ['get', 'point_count'],
              16,
              100,
              22,
              1000,
              28,
            ],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.9,
          },
        })
      }

      if (!map.getLayer('detections-cluster-count')) {
        map.addLayer({
          id: 'detections-cluster-count',
          type: 'symbol',
          source: DETECTIONS_SOURCE,
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-size': 11,
          },
          paint: {
            'text-color': '#ffffff',
          },
        })
      }

      if (!map.getLayer('detections-points')) {
        map.addLayer({
          id: 'detections-points',
          type: 'circle',
          source: DETECTIONS_SOURCE,
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': ['get', 'color'],
            'circle-radius': 5,
            'circle-stroke-width': 1.25,
            'circle-stroke-color': '#ffffff',
          },
        })
      }

      const showIcm = activeMode === 'icm'
      map.setLayoutProperty(
        'icm-points-layer',
        'visibility',
        showIcm ? 'visible' : 'none'
      )
      map.setLayoutProperty(
        'detections-clusters',
        'visibility',
        showIcm ? 'none' : 'visible'
      )
      map.setLayoutProperty(
        'detections-cluster-count',
        'visibility',
        showIcm ? 'none' : 'visible'
      )
      map.setLayoutProperty(
        'detections-points',
        'visibility',
        showIcm ? 'none' : 'visible'
      )
    },
    [activeMode, detectionsGeoJson, icmGeoJson]
  )

  const syncDataLayersRef = useRef(syncDataLayers)
  useEffect(() => {
    syncDataLayersRef.current = syncDataLayers
  }, [syncDataLayers])

  const initialBoundsRef = useRef(bounds)
  useEffect(() => {
    initialBoundsRef.current = bounds
  }, [bounds])

  // Initialize MapLibre map
  useEffect(() => {
    const container = containerRef.current
    if (!container || mapRef.current) return

    const map = new maplibregl.Map({
      container,
      style: resolveMapStyle(basemap),
      center: [-55.5, -12.5],
      zoom: 5,
      attributionControl: { compact: true },
    })

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right'
    )

    const popup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: true,
      offset: 12,
      maxWidth: '280px',
      className: 'trip-map-popup',
    })
    popupRef.current = popup

    map.on('load', () => {
      syncDataLayersRef.current(map)
      if (initialBoundsRef.current) {
        map.fitBounds(initialBoundsRef.current, {
          padding: 48,
          maxZoom: 15,
          duration: 0,
        })
      }
    })

    map.on('style.load', () => {
      syncDataLayersRef.current(map)
    })

    for (const layerId of [
      'icm-points-layer',
      'detections-clusters',
      'detections-points',
    ]) {
      map.on('mouseenter', layerId, () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', layerId, () => {
        map.getCanvas().style.cursor = ''
      })
    }

    map.on('click', 'icm-points-layer', (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const coords = feature.geometry.coordinates as [number, number]
      const props = feature.properties as Record<string, unknown>
      const condColor = escapeHtml(String(props.color ?? '#94a3b8'))
      const panelas = Number(props.panelas ?? 0)
      const remendos = Number(props.remendos ?? 0)
      const trincas = Number(props.trincas ?? 0)
      const hasDefects = panelas > 0 || remendos > 0 || trincas > 0

      const defectsHtml = hasDefects
        ? `
          <div style="display:flex;flex-wrap:wrap;gap:8px;padding:8px 12px;border-top:1px solid var(--border);font-size:11px;color:var(--muted-foreground);">
            ${panelas > 0 ? `<span>Panelas <strong style="color:var(--foreground);font-variant-numeric:tabular-nums;">${panelas}</strong></span>` : ''}
            ${remendos > 0 ? `<span>Remendos <strong style="color:var(--foreground);font-variant-numeric:tabular-nums;">${remendos}</strong></span>` : ''}
            ${trincas > 0 ? `<span>Trincas <strong style="color:var(--foreground);font-variant-numeric:tabular-nums;">${trincas}</strong></span>` : ''}
          </div>
        `
        : ''

      const html = `
        <div style="min-width:228px;">
          <div style="padding:10px 32px 10px 12px;border-bottom:1px solid var(--border);display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--foreground);">
              <span style="width:8px;height:8px;border-radius:9999px;background:${condColor};flex-shrink:0;"></span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(String(props.label ?? ''))}</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="display:inline-flex;align-items:center;padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:600;background:color-mix(in oklch, ${condColor} 18%, transparent);color:${condColor};">
                ${escapeHtml(String(props.condition ?? ''))}
              </span>
              <span style="font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">
                Segmento #${escapeHtml(String(props.segmentIndex ?? ''))}
              </span>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--border);">
            <div style="background:var(--popover);padding:8px 10px;display:flex;flex-direction:column;gap:1px;">
              <span style="font-size:10px;color:var(--muted-foreground);">ICM</span>
              <strong style="font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;color:${condColor};">${Number(props.icm ?? 0).toFixed(1)}</strong>
            </div>
            <div style="background:var(--popover);padding:8px 10px;display:flex;flex-direction:column;gap:1px;">
              <span style="font-size:10px;color:var(--muted-foreground);">IP</span>
              <strong style="font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--foreground);">${Number(props.ip ?? 0).toFixed(1)}</strong>
            </div>
            <div style="background:var(--popover);padding:8px 10px;display:flex;flex-direction:column;gap:1px;">
              <span style="font-size:10px;color:var(--muted-foreground);">IC</span>
              <strong style="font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--foreground);">${Number(props.ic ?? 0).toFixed(1)}</strong>
            </div>
          </div>

          ${defectsHtml}

          <div style="padding:6px 12px;border-top:1px solid var(--border);background:color-mix(in oklch, var(--muted) 45%, transparent);font-size:10px;font-family:ui-monospace,monospace;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">
            ${escapeHtml(String(props.lat ?? ''))}, ${escapeHtml(String(props.lon ?? ''))}
          </div>
        </div>
      `
      popup.setLngLat(coords).setHTML(html).addTo(map)
    })

    map.on('click', 'detections-clusters', async (e: MapLayerMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, {
        layers: ['detections-clusters'],
      })
      const cluster = features[0]
      if (!cluster || cluster.geometry.type !== 'Point') return
      const clusterId = Number(cluster.properties?.cluster_id)
      const source = map.getSource(DETECTIONS_SOURCE) as GeoJSONSource
      if (!source || Number.isNaN(clusterId)) return
      try {
        const zoom = await source.getClusterExpansionZoom(clusterId)
        map.easeTo({
          center: cluster.geometry.coordinates as [number, number],
          zoom,
          duration: 400,
        })
      } catch {
        // Ignore expansion errors if source refreshed mid-click
      }
    })

    map.on('click', 'detections-points', (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const coords = feature.geometry.coordinates as [number, number]
      const props = feature.properties as Record<string, unknown>
      const discColor = escapeHtml(String(props.color ?? '#3b82f6'))
      const qualColor = escapeHtml(String(props.qualityColor ?? '#94a3b8'))
      const prob = Math.max(0, Math.min(100, Number(props.prob ?? 0)))

      const html = `
        <div style="min-width:228px;">
          <div style="padding:10px 32px 10px 12px;border-bottom:1px solid var(--border);display:flex;flex-direction:column;gap:3px;">
            <div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--foreground);">
              <span style="width:8px;height:8px;border-radius:9999px;background:${discColor};flex-shrink:0;"></span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(String(props.className ?? 'Detecção'))}</span>
            </div>
            <span style="font-size:11px;color:var(--muted-foreground);">
              ${escapeHtml(String(props.discipline ?? ''))}
            </span>
          </div>

          <div style="padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                <span style="color:var(--muted-foreground);">Confiança da IA</span>
                <strong style="color:var(--foreground);font-variant-numeric:tabular-nums;">${prob}%</strong>
              </div>
              <div style="height:6px;width:100%;border-radius:9999px;background:var(--muted);overflow:hidden;">
                <div style="height:100%;width:${prob}%;border-radius:9999px;background:${discColor};"></div>
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
              <span style="color:var(--muted-foreground);">Qualidade</span>
              <span style="display:inline-flex;align-items:center;padding:1px 8px;border-radius:9999px;font-size:10px;font-weight:600;background:color-mix(in oklch, ${qualColor} 18%, transparent);color:${qualColor};">
                ${escapeHtml(String(props.quality ?? 'Sem avaliação'))}
              </span>
            </div>
          </div>

          <div style="padding:6px 12px;border-top:1px solid var(--border);background:color-mix(in oklch, var(--muted) 45%, transparent);font-size:10px;font-family:ui-monospace,monospace;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">
            ${escapeHtml(String(props.lat ?? ''))}, ${escapeHtml(String(props.lon ?? ''))}
          </div>
        </div>
      `
      popup.setLngLat(coords).setHTML(html).addTo(map)
    })

    mapRef.current = map

    return () => {
      popup.remove()
      popupRef.current = null
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Switch basemap style only after initial mount
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (initialBasemapRef.current === basemap) return
    initialBasemapRef.current = basemap
    map.setStyle(resolveMapStyle(basemap))
  }, [basemap])

  // Sync GeoJSON data and visibility
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    syncDataLayers(map)
  }, [syncDataLayers])

  const hasAnyGeo = validSegments.length > 0 || validDetections.length > 0

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base font-semibold tracking-tight">
              Mapa da viagem
            </CardTitle>
            {activeFilterCount > 0 && (
              <Badge variant="secondary">
                {activeMode === 'icm'
                  ? `${filteredSegments.length.toLocaleString('pt-BR')} de ${validSegments.length.toLocaleString('pt-BR')} seg.`
                  : `${filteredDetections.length.toLocaleString('pt-BR')} de ${validDetections.length.toLocaleString('pt-BR')} det.`}
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs">
            {activeMode === 'icm'
              ? `${validSegments.length.toLocaleString('pt-BR')} pontos ICM georreferenciados ao longo da rodovia.`
              : `${validDetections.length.toLocaleString('pt-BR')} detecções agrupadas em clusters WebGL.`}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layer mode switcher */}
          <div
            role="group"
            aria-label="Camada do mapa"
            className="inline-flex h-8 shrink-0 items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-transparent"
          >
            <button
              type="button"
              disabled={validSegments.length === 0}
              aria-pressed={activeMode === 'icm'}
              onClick={() => setLayerMode('icm')}
              className={cn(
                'inline-flex h-full cursor-pointer items-center justify-center px-3 text-xs font-medium transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-40',
                activeMode === 'icm'
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              ICM
            </button>
            <button
              type="button"
              disabled={validDetections.length === 0}
              aria-pressed={activeMode === 'detections'}
              onClick={() => setLayerMode('detections')}
              className={cn(
                'inline-flex h-full cursor-pointer items-center justify-center px-3 text-xs font-medium transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-40',
                activeMode === 'detections'
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              Detecções
            </button>
          </div>

          {/* Basemap switcher */}
          <div
            role="group"
            aria-label="Estilo do mapa"
            className="inline-flex h-8 shrink-0 items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-transparent"
          >
            <button
              type="button"
              aria-pressed={basemap === 'map'}
              onClick={() => setBasemap('map')}
              className={cn(
                'inline-flex h-full cursor-pointer items-center justify-center px-3 text-xs font-medium transition-colors outline-none',
                basemap === 'map'
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              Mapa
            </button>
            <button
              type="button"
              aria-pressed={basemap === 'satellite'}
              onClick={() => setBasemap('satellite')}
              className={cn(
                'inline-flex h-full cursor-pointer items-center justify-center px-3 text-xs font-medium transition-colors outline-none',
                basemap === 'satellite'
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              Satélite
            </button>
          </div>

          {/* Filters Popover (adapted from frontend-rdt detection-map) */}
          {hasAnyGeo && (
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline">
                  <SlidersHorizontal data-icon="inline-start" />
                  Filtros
                  {activeFilterCount > 0 && (
                    <Badge variant="default">{activeFilterCount}</Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="flex max-h-[540px] w-80 max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b px-3.5 py-2.5">
                  <span className="text-xs font-semibold tracking-tight text-foreground">
                    {activeMode === 'icm'
                      ? 'Filtros de ICM'
                      : 'Filtros de detecção'}
                  </span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetActiveFilters}
                      className="cursor-pointer text-xs font-medium text-primary hover:underline"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>

                {/* Scrollable body */}
                <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
                  {activeMode === 'icm' ? (
                    <>
                      {/* 1. DNIT Conditions */}
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          Condição DNIT
                        </span>
                        <div className="flex flex-col gap-1">
                          {CONDITION_ORDER.map((key) => {
                            const meta = CONDITION_META[key]
                            return (
                              <label
                                key={key}
                                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted/60"
                              >
                                <span className="flex items-center gap-2">
                                  <Checkbox
                                    checked={conditionFilters[key]}
                                    onCheckedChange={(checked) =>
                                      setConditionFilters((prev) => ({
                                        ...prev,
                                        [key]: checked === true,
                                      }))
                                    }
                                  />
                                  <span
                                    className="size-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: meta.color }}
                                  />
                                  <span className="font-medium text-foreground">
                                    {key}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {meta.range}
                                  </span>
                                </span>
                                <span className="font-mono text-muted-foreground tabular-nums">
                                  {icmConditionCounts[key]}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </div>

                      <Separator />

                      {/* 2. Minimum ICM Slider */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-muted-foreground">
                            ICM mínimo
                          </span>
                          <Badge variant="secondary" className="tabular-nums">
                            {minIcmThreshold}
                          </Badge>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={minIcmThreshold}
                          onChange={(e) =>
                            setMinIcmThreshold(Number(e.target.value))
                          }
                          aria-label="ICM mínimo"
                          className="w-full cursor-pointer accent-primary"
                        />
                        <div className="flex items-center justify-between gap-1">
                          {ICM_MIN_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setMinIcmThreshold(preset)}
                              className={cn(
                                'cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium tabular-nums transition-colors',
                                minIcmThreshold === preset
                                  ? 'bg-muted text-foreground'
                                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                              )}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* 1. Disciplines */}
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          Disciplinas
                        </span>
                        <div className="flex flex-col gap-1">
                          {DISCIPLINE_ORDER.map((disc) => {
                            const meta = DISCIPLINE_META[disc]
                            return (
                              <label
                                key={disc}
                                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted/60"
                              >
                                <span className="flex items-center gap-2">
                                  <Checkbox
                                    checked={Boolean(disciplineFilters[disc])}
                                    onCheckedChange={(checked) =>
                                      setDisciplineFilters((prev) => ({
                                        ...prev,
                                        [disc]: checked === true,
                                      }))
                                    }
                                  />
                                  <span
                                    className="size-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: meta.color }}
                                  />
                                  <span className="font-medium text-foreground">
                                    {meta.label}
                                  </span>
                                </span>
                                <span className="font-mono text-muted-foreground tabular-nums">
                                  {(
                                    detectionCounts.disciplines[disc] ?? 0
                                  ).toLocaleString('pt-BR')}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </div>

                      <Separator />

                      {/* 2. Quality */}
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          Qualidade
                        </span>
                        <div className="flex flex-col gap-1">
                          {QUALITY_ORDER.map((qual) => (
                            <label
                              key={qual}
                              className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted/60"
                            >
                              <span className="flex items-center gap-2">
                                <Checkbox
                                  checked={qualityFilters[qual]}
                                  onCheckedChange={(checked) =>
                                    setQualityFilters((prev) => ({
                                      ...prev,
                                      [qual]: checked === true,
                                    }))
                                  }
                                />
                                <span
                                  className="size-2 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: QUALITY_COLORS[qual],
                                  }}
                                />
                                <span className="font-medium text-foreground">
                                  {qual}
                                </span>
                              </span>
                              <span className="font-mono text-muted-foreground tabular-nums">
                                {(
                                  detectionCounts.qualities[qual] ?? 0
                                ).toLocaleString('pt-BR')}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <Separator />

                      {/* 3. Minimum Confidence / Probability Slider */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-muted-foreground">
                            Probabilidade mínima
                          </span>
                          <Badge variant="secondary" className="tabular-nums">
                            {probThreshold}%
                          </Badge>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={probThreshold}
                          onChange={(e) =>
                            setProbThreshold(Number(e.target.value))
                          }
                          aria-label="Probabilidade mínima de corte"
                          className="w-full cursor-pointer accent-primary"
                        />
                        <div className="flex items-center justify-between gap-1">
                          {PROB_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setProbThreshold(preset)}
                              className={cn(
                                'cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium tabular-nums transition-colors',
                                probThreshold === preset
                                  ? 'bg-muted text-foreground'
                                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                              )}
                            >
                              {preset}%
                            </button>
                          ))}
                        </div>
                      </div>

                      <Separator />

                      {/* 4. Class Name Search + Multi-select */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-muted-foreground">
                            Nome da classe
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAllClassesSelected(true)}
                              className="cursor-pointer font-medium text-primary hover:underline"
                            >
                              Todas
                            </button>
                            <span className="text-border">|</span>
                            <button
                              type="button"
                              onClick={() => setAllClassesSelected(false)}
                              className="cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
                            >
                              Nenhuma
                            </button>
                          </div>
                        </div>

                        <InputGroup>
                          <InputGroupAddon align="inline-start">
                            <Search aria-hidden="true" />
                          </InputGroupAddon>
                          <InputGroupInput
                            value={classSearchQuery}
                            onChange={(e) =>
                              setClassSearchQuery(e.target.value)
                            }
                            placeholder="Buscar classe..."
                            aria-label="Buscar classe"
                          />
                          {classSearchQuery && (
                            <InputGroupAddon align="inline-end">
                              <InputGroupButton
                                size="icon-xs"
                                aria-label="Limpar busca"
                                onClick={() => setClassSearchQuery('')}
                              >
                                <X />
                              </InputGroupButton>
                            </InputGroupAddon>
                          )}
                        </InputGroup>

                        <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto pr-1">
                          {filteredClassOptions.length === 0 ? (
                            <p className="py-3 text-center text-xs text-muted-foreground">
                              Nenhuma classe encontrada
                            </p>
                          ) : (
                            filteredClassOptions.map((cls) => {
                              const checked = !excludedClasses.has(cls.name)
                              const meta = DISCIPLINE_META[cls.discipline]
                              return (
                                <label
                                  key={cls.name}
                                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted/60"
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <Checkbox
                                      checked={checked}
                                      onCheckedChange={() =>
                                        toggleClassFilter(cls.name)
                                      }
                                    />
                                    <span
                                      className="size-2 shrink-0 rounded-full"
                                      style={{
                                        backgroundColor:
                                          meta?.color ?? '#3b82f6',
                                      }}
                                      title={meta?.label ?? cls.discipline}
                                    />
                                    <span
                                      className="truncate font-medium text-foreground"
                                      title={cls.name}
                                    >
                                      {cls.name}
                                    </span>
                                  </span>
                                  <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                                    {cls.count.toLocaleString('pt-BR')}
                                  </span>
                                </label>
                              )
                            })
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Footer summary */}
                <div className="border-t bg-muted/30 px-3.5 py-2 text-center text-xs text-muted-foreground tabular-nums">
                  {activeMode === 'icm' ? (
                    <>
                      <span className="font-semibold text-foreground">
                        {filteredSegments.length.toLocaleString('pt-BR')}
                      </span>{' '}
                      de{' '}
                      <span className="font-semibold text-foreground">
                        {validSegments.length.toLocaleString('pt-BR')}
                      </span>{' '}
                      segmentos visíveis
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-foreground">
                        {filteredDetections.length.toLocaleString('pt-BR')}
                      </span>{' '}
                      de{' '}
                      <span className="font-semibold text-foreground">
                        {validDetections.length.toLocaleString('pt-BR')}
                      </span>{' '}
                      detecções visíveis
                    </>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!bounds}
            aria-label="Centralizar no trajeto"
            title="Centralizar no trajeto"
            onClick={fitToBounds}
          >
            <LocateFixed />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {isError && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {getApiErrorMessage(
                  error,
                  'Não foi possível carregar os dados georreferenciados.'
                )}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                <RefreshCw data-icon="inline-start" />
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Map viewport */}
        {isLoading ? (
          <Skeleton className="h-[520px] w-full rounded-lg" />
        ) : !hasAnyGeo ? (
          <div className="flex h-80 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-center">
            <MapPin
              className="size-8 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-foreground">
              Nenhuma coordenada disponível para esta viagem
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              Assim que os frames GPS forem processados, os pontos e detecções
              aparecerão no mapa.
            </p>
          </div>
        ) : (
          <div className="relative h-[520px] w-full overflow-hidden rounded-lg border border-border bg-muted/20">
            <div ref={containerRef} className="h-full w-full" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
