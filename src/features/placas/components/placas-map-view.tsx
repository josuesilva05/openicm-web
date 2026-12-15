import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  AlertCircle,
  Filter,
  Layers,
  MapPin,
  Navigation,
  X,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useTrips } from '@/features/viagens'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { usePlacas, useTripMatchedPlates } from '../hooks/use-placas'
import { parsePlacaCoords } from '../types'

maplibregl.setWorkerUrl(maplibreWorkerUrl)

const OPENFREEMAP_LIBERTY = 'https://tiles.openfreemap.org/styles/liberty'
const ESRI_SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: '© Esri & contributors',
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      minzoom: 0,
      maxzoom: 22,
    },
  ],
}

type BasemapId = 'liberty' | 'satellite'
type PlateStatus = 'convergente' | 'divergente' | 'faltou'

const STATUS_META: Record<
  PlateStatus,
  { label: string; color: string; dotClass: string }
> = {
  convergente: {
    label: 'Convergente',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
  },
  divergente: {
    label: 'Divergente',
    color: '#f43f5e',
    dotClass: 'bg-rose-500',
  },
  faltou: {
    label: 'Faltou',
    color: '#f59e0b',
    dotClass: 'bg-amber-500',
  },
}

const STATUS_ORDER: PlateStatus[] = ['convergente', 'divergente', 'faltou']

function resolveStatus(raw: unknown): PlateStatus | null {
  const s = String(raw ?? '').toLowerCase()
  if (s.includes('convergente')) return 'convergente'
  if (s.includes('divergente')) return 'divergente'
  if (s.includes('faltou')) return 'faltou'
  return null
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

interface PointFeature {
  type: 'Feature'
  geometry: {
    type: 'Point'
    coordinates: [number, number]
  }
  properties: {
    id: number | string
    serial: string
    rodovia: string
    km: string
    lado: string
    classe: string
    status: PlateStatus | 'cadastro'
    color: string
    prob: number | null
  }
}

interface PointFeatureCollection {
  type: 'FeatureCollection'
  features: PointFeature[]
}

export function PlacasMapView() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [basemap, setBasemap] = useState<BasemapId>('liberty')
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null)
  const [cursorCoords, setCursorCoords] = useState<string | null>(null)

  const [statusFilters, setStatusFilters] = useState<
    Record<PlateStatus, boolean>
  >({
    convergente: true,
    divergente: true,
    faltou: true,
  })
  const [probThreshold, setProbThreshold] = useState(0)

  const tripsQuery = useTrips({
    page: 1,
    limit: 100,
    sortBy: [{ id: 'created_at', desc: true }],
  })
  const trips = tripsQuery.data?.data ?? []

  // General inventory plates (used when no trip is selected)
  const platesQuery = usePlacas({
    page: 1,
    limit: 500,
    sortBy: [{ id: 'id', desc: true }],
  })

  // Matched plates for a specific trip (GET /geo/trips/:tripId/plates)
  const matchedQuery = useTripMatchedPlates(selectedTripId)

  const statusCounts = useMemo<Record<PlateStatus, number>>(() => {
    const counts: Record<PlateStatus, number> = {
      convergente: 0,
      divergente: 0,
      faltou: 0,
    }
    const features = matchedQuery.data?.features ?? []
    for (const f of features) {
      const st = resolveStatus(f.properties?.status)
      if (st) counts[st] += 1
    }
    return counts
  }, [matchedQuery.data])

  const geojson = useMemo<PointFeatureCollection>(() => {
    if (selectedTripId !== null) {
      const rawFeatures = matchedQuery.data?.features ?? []
      const features: PointFeature[] = []
      for (const f of rawFeatures) {
        if (f.geometry?.type !== 'Point') continue
        const coords = f.geometry.coordinates
        if (
          !Array.isArray(coords) ||
          coords.length !== 2 ||
          !Number.isFinite(coords[0]) ||
          !Number.isFinite(coords[1])
        ) {
          continue
        }
        const props = f.properties ?? {}
        const status = resolveStatus(props.status)
        if (status && !statusFilters[status]) continue

        const rawProb = props.prob != null ? Number(props.prob) : null
        const probPct =
          rawProb != null && Number.isFinite(rawProb)
            ? rawProb <= 1
              ? rawProb * 100
              : rawProb
            : null
        if (probThreshold > 0 && probPct != null && probPct < probThreshold) {
          continue
        }

        const kmIni = String(props.km_inicial ?? props.km ?? '').trim()
        const kmFim = String(props.km_final ?? '').trim()
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [coords[0], coords[1]] },
          properties: {
            id: String(props.id ?? props.serial ?? `plate-${features.length}`),
            serial: String(props.serial ?? props.codigo ?? props.id ?? 'Placa'),
            rodovia: String(props.rodovia ?? '—'),
            km:
              kmIni && kmFim && kmFim !== kmIni
                ? `${kmIni} – ${kmFim}`
                : kmIni || kmFim || '—',
            lado: String(props.lado ?? '—'),
            classe: String(props.classe ?? props.class_name ?? '—'),
            status: status ?? 'cadastro',
            color: status ? STATUS_META[status].color : '#2563eb',
            prob: probPct,
          },
        })
      }
      return { type: 'FeatureCollection', features }
    }

    const items = platesQuery.data?.data ?? []
    const features: PointFeature[] = []
    for (const p of items) {
      const coords = parsePlacaCoords(p)
      if (!coords) continue
      const kmIni = p.km_inicial?.trim()
      const kmFim = p.km_final?.trim()
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: coords,
        },
        properties: {
          id: p.id,
          serial: p.serial || `#${p.id}`,
          rodovia: p.rodovia || '—',
          km:
            kmIni && kmFim && kmFim !== kmIni
              ? `${kmIni} – ${kmFim}`
              : kmIni || kmFim || '—',
          lado: p.lado || '—',
          classe: p.classe || '—',
          status: 'cadastro',
          color: '#2563eb',
          prob: null,
        },
      })
    }
    return { type: 'FeatureCollection', features }
  }, [
    selectedTripId,
    matchedQuery.data,
    platesQuery.data,
    statusFilters,
    probThreshold,
  ])

  const setupLayers = (map: maplibregl.Map) => {
    if (map.getSource('placas')) return

    map.addSource('placas', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
      cluster: true,
      clusterMaxZoom: 13,
      clusterRadius: 44,
    })

    map.addLayer({
      id: 'placas-clusters',
      type: 'circle',
      source: 'placas',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#2563eb',
        'circle-radius': ['step', ['get', 'point_count'], 16, 25, 22, 100, 28],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    })

    map.addLayer({
      id: 'placas-cluster-count',
      type: 'symbol',
      source: 'placas',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-size': 12,
      },
      paint: {
        'text-color': '#ffffff',
      },
    })

    map.addLayer({
      id: 'placas-points',
      type: 'circle',
      source: 'placas',
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': ['coalesce', ['get', 'color'], '#2563eb'],
        'circle-radius': 6.5,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    })

    map.on('click', 'placas-clusters', (e: maplibregl.MapLayerMouseEvent) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const clusterId = feature.properties?.cluster_id as number | undefined
      const source = map.getSource('placas') as
        | maplibregl.GeoJSONSource
        | undefined
      if (clusterId == null || !source) return
      source.getClusterExpansionZoom(clusterId).then((zoom) => {
        map.easeTo({
          center: feature.geometry.type === 'Point'
            ? (feature.geometry.coordinates as [number, number])
            : map.getCenter(),
          zoom,
        })
      })
    })

    map.on('click', 'placas-points', (e: maplibregl.MapLayerMouseEvent) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const coords = feature.geometry.coordinates.slice() as [number, number]
      const props = feature.properties as Record<string, unknown>
      const statusKey = resolveStatus(props.status)
      const statusBadge = statusKey
        ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;padding:1px 7px;border-radius:999px;background:${STATUS_META[statusKey].color}22;color:${STATUS_META[statusKey].color};">${STATUS_META[statusKey].label}</span>`
        : ''
      const probLine =
        props.prob != null && props.prob !== 'null'
          ? `<div><span style="opacity:.65">Confiança:</span> ${Math.round(Number(props.prob))}%</div>`
          : ''
      const html = `
        <div style="font-size:12px;min-width:190px;line-height:1.5;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <strong style="font-weight:600;">${escapeHtml(String(props.serial ?? ''))}</strong>
            ${statusBadge}
          </div>
          <div><span style="opacity:.65">Rodovia:</span> ${escapeHtml(String(props.rodovia ?? '—'))}</div>
          <div><span style="opacity:.65">Km:</span> ${escapeHtml(String(props.km ?? '—'))}</div>
          <div><span style="opacity:.65">Lado:</span> ${escapeHtml(String(props.lado ?? '—'))}</div>
          <div><span style="opacity:.65">Classe:</span> ${escapeHtml(String(props.classe ?? '—'))}</div>
          ${probLine}
        </div>
      `
      new maplibregl.Popup({ className: 'trip-map-popup', offset: 10 })
        .setLngLat(coords)
        .setHTML(html)
        .addTo(map)
    })

    for (const layer of ['placas-clusters', 'placas-points']) {
      map.on('mouseenter', layer, () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = ''
      })
    }
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el || mapRef.current) return

    const map = new maplibregl.Map({
      container: el,
      style: OPENFREEMAP_LIBERTY,
      center: [-55.5, -13.0],
      zoom: 5,
    })

    map.addControl(new maplibregl.NavigationControl(), 'bottom-right')
    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' }),
      'bottom-left'
    )

    map.on('mousemove', (e) => {
      setCursorCoords(`${e.lngLat.lat.toFixed(5)}, ${e.lngLat.lng.toFixed(5)}`)
    })
    map.on('mouseout', () => setCursorCoords(null))

    map.on('load', () => {
      setupLayers(map)
      setMapReady(true)
    })

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      setMapReady(false)
    }
  }, [])

  // Switch basemap cleanly and re-attach GeoJSON layers
  const handleBasemapChange = (next: BasemapId) => {
    if (next === basemap) return
    setBasemap(next)
    const map = mapRef.current
    if (!map) return
    setMapReady(false)
    map.setStyle(next === 'satellite' ? ESRI_SATELLITE_STYLE : OPENFREEMAP_LIBERTY)
    map.once('styledata', () => {
      setupLayers(map)
      setMapReady(true)
    })
  }

  // Update GeoJSON data and fit bounds when data/filters change
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    const source = map.getSource('placas') as
      | maplibregl.GeoJSONSource
      | undefined
    if (!source) return
    source.setData(
      geojson as unknown as Parameters<maplibregl.GeoJSONSource['setData']>[0]
    )

    if (geojson.features.length > 0) {
      const bounds = new maplibregl.LngLatBounds()
      for (const f of geojson.features) {
        bounds.extend(f.geometry.coordinates)
      }
      map.fitBounds(bounds, { padding: 56, maxZoom: 14, duration: 500 })
    }
  }, [geojson, mapReady])

  const activeFiltersCount =
    STATUS_ORDER.filter((s) => !statusFilters[s]).length +
    (probThreshold > 0 ? 1 : 0)

  const isDataLoading =
    selectedTripId !== null ? matchedQuery.isLoading : platesQuery.isLoading
  const isDataError =
    selectedTripId !== null ? matchedQuery.isError : platesQuery.isError
  const dataError =
    selectedTripId !== null ? matchedQuery.error : platesQuery.error

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border bg-card">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <MapPin className="size-4 text-primary" aria-hidden="true" />
          <span>
            {selectedTripId !== null
              ? `Placas conferidas — Viagem #${selectedTripId}`
              : 'Mapa geral de placas'}
          </span>
        </div>
        <span className="text-muted-foreground tabular-nums">
          {geojson.features.length.toLocaleString('pt-BR')}{' '}
          {geojson.features.length === 1 ? 'placa visível' : 'placas visíveis'}
        </span>
      </div>

      {isDataError && (
        <div className="p-3">
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {getApiErrorMessage(
                  dataError,
                  'Erro ao carregar placas no mapa.'
                )}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  selectedTripId !== null
                    ? matchedQuery.refetch()
                    : platesQuery.refetch()
                }
              >
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      )}

      <div className="relative min-h-[560px] flex-1">
        {isDataLoading && (
          <Skeleton className="absolute inset-0 z-10 rounded-none" />
        )}

        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {/* Top-left: Trip Selector */}
        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 rounded-lg border bg-card/95 p-1 shadow-md backdrop-blur-xs">
          <Navigation
            className="ml-2 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <Select
            value={selectedTripId !== null ? String(selectedTripId) : 'ALL'}
            onValueChange={(v) =>
              setSelectedTripId(v === 'ALL' ? null : Number(v))
            }
          >
            <SelectTrigger className="h-7 w-60 border-0 bg-transparent text-xs shadow-none focus-visible:ring-0">
              <SelectValue
                placeholder={
                  tripsQuery.isLoading
                    ? 'Carregando viagens...'
                    : 'Todas as placas (cadastro)'
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas as placas (cadastro)</SelectItem>
              {trips.map((trip) => (
                <SelectItem key={trip.id} value={String(trip.id)}>
                  #{trip.id} · {trip.starting_city || 'Início'} →{' '}
                  {trip.ending_city || 'Fim'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(tripsQuery.isLoading || matchedQuery.isFetching) && (
            <Spinner className="mr-1.5 size-3.5 text-muted-foreground" />
          )}

          {selectedTripId !== null && !matchedQuery.isFetching && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Limpar filtro de viagem"
              onClick={() => setSelectedTripId(null)}
            >
              <X />
            </Button>
          )}
        </div>

        {/* Top-right: Status Filters + Basemap Switcher */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
          {selectedTripId !== null && (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-card/95 shadow-md backdrop-blur-xs"
                >
                  <Filter data-icon="inline-start" />
                  Filtros
                  {activeFiltersCount > 0 && (
                    <span className="ml-1 inline-flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-3 text-xs">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-semibold text-foreground">
                      Status da conferência
                    </span>
                    {STATUS_ORDER.map((st) => {
                      const meta = STATUS_META[st]
                      return (
                        <label
                          key={st}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1 hover:bg-muted/50"
                        >
                          <span className="flex items-center gap-2">
                            <Checkbox
                              checked={statusFilters[st]}
                              onCheckedChange={(checked) =>
                                setStatusFilters((prev) => ({
                                  ...prev,
                                  [st]: checked === true,
                                }))
                              }
                            />
                            <span
                              className={cn(
                                'size-2 rounded-full',
                                meta.dotClass
                              )}
                            />
                            <span>{meta.label}</span>
                          </span>
                          <span className="font-mono text-muted-foreground tabular-nums">
                            {statusCounts[st]}
                          </span>
                        </label>
                      )
                    })}
                  </div>

                  <Separator />

                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">
                        Confiança mínima
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {probThreshold}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={probThreshold}
                      onChange={(e) => setProbThreshold(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-primary"
                      aria-label="Confiança mínima"
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          <div
            role="group"
            aria-label="Camada do mapa"
            className="inline-flex h-8 items-center divide-x divide-border overflow-hidden rounded-lg border bg-card/95 shadow-md backdrop-blur-xs"
          >
            <button
              type="button"
              aria-pressed={basemap === 'liberty'}
              onClick={() => handleBasemapChange('liberty')}
              className={cn(
                'inline-flex h-full cursor-pointer items-center gap-1.5 px-2.5 text-xs font-medium transition-colors',
                basemap === 'liberty'
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              <Layers className="size-3.5" aria-hidden="true" />
              Mapa
            </button>
            <button
              type="button"
              aria-pressed={basemap === 'satellite'}
              onClick={() => handleBasemapChange('satellite')}
              className={cn(
                'inline-flex h-full cursor-pointer items-center gap-1.5 px-2.5 text-xs font-medium transition-colors',
                basemap === 'satellite'
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              Satélite
            </button>
          </div>
        </div>

        {/* Bottom-left: Legend (when trip selected) + cursor coords */}
        <div className="pointer-events-none absolute bottom-10 left-3 z-20 flex flex-wrap items-center gap-2">
          {selectedTripId !== null && (
            <div className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-card/95 px-3 py-1.5 text-xs shadow-md backdrop-blur-xs">
              {STATUS_ORDER.map((st) => (
                <span key={st} className="inline-flex items-center gap-1.5">
                  <span
                    className={cn('size-2 rounded-full', STATUS_META[st].dotClass)}
                  />
                  <span className="text-muted-foreground">
                    {STATUS_META[st].label}
                  </span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {statusCounts[st]}
                  </span>
                </span>
              ))}
            </div>
          )}

          {cursorCoords && (
            <div className="rounded-lg border bg-card/90 px-2.5 py-1 font-mono text-[11px] text-muted-foreground shadow-sm backdrop-blur-xs tabular-nums">
              {cursorCoords}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
