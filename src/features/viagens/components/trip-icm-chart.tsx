import type { ReactNode } from 'react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { curveLinear } from 'd3-shape'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react'
import { Area, AreaChart } from '@/components/charts/area-chart'
import {
  ChartBrush,
  type ChartBrushSelection,
} from '@/components/charts/chart-brush'
import { Grid } from '@/components/charts/grid'
import { ChartTooltip, TooltipHeader } from '@/components/charts/tooltip'
import { XAxis } from '@/components/charts/x-axis'
import { YAxis } from '@/components/charts/y-axis'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { TripIcmSegment } from '../types'
import {
  SegmentImagesDialog,
  type SelectedIcmSegment,
} from './segment-images-dialog'

interface TripIcmChartProps {
  tripId: number
  segments: TripIcmSegment[]
  isLoading: boolean
  isError: boolean
  error: unknown
  useRoadKm: boolean
  onRetry: () => void
  actions?: ReactNode
}

type MetricKey = 'icm' | 'ip' | 'ic'
type ConditionKey = 'Bom' | 'Regular' | 'Ruim' | 'Péssimo'

type ConditionStyle = {
  key: ConditionKey
  label: string
  range: string
  color: string
  dotClass: string
  pillClass: string
}

const EPOCH_MS = Date.UTC(2026, 0, 1)
const DAY_MS = 24 * 60 * 60 * 1000
const BRUSH_ENABLE_THRESHOLD = 40
const DEFAULT_BRUSH_WINDOW = 60

const CONDITION_STYLES: Record<ConditionKey, ConditionStyle> = {
  Bom: {
    key: 'Bom',
    label: 'Bom',
    range: '< 30',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
    pillClass:
      'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  },
  Regular: {
    key: 'Regular',
    label: 'Regular',
    range: '30–50',
    color: '#eab308',
    dotClass: 'bg-yellow-500',
    pillClass:
      'border-yellow-500/25 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300',
  },
  Ruim: {
    key: 'Ruim',
    label: 'Ruim',
    range: '50–70',
    color: '#f97316',
    dotClass: 'bg-orange-500',
    pillClass:
      'border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-400',
  },
  Péssimo: {
    key: 'Péssimo',
    label: 'Péssimo',
    range: '≥ 70',
    color: '#f43f5e',
    dotClass: 'bg-rose-500',
    pillClass:
      'border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-400',
  },
}

const CONDITION_ORDER: ConditionKey[] = ['Bom', 'Regular', 'Ruim', 'Péssimo']

function getCondition(icm: number): ConditionStyle {
  if (icm < 30) return CONDITION_STYLES.Bom
  if (icm <= 50) return CONDITION_STYLES.Regular
  if (icm < 70) return CONDITION_STYLES.Ruim
  return CONDITION_STYLES.Péssimo
}

function getSegmentLabel(segment: TripIcmSegment, useRoadKm: boolean): string {
  if (useRoadKm && segment.road_km_name) {
    return segment.road_km_name
  }
  return segment.start_km_name || `Seg. ${segment.segment_index}`
}

function getShortSegmentLabel(
  segment: TripIcmSegment,
  useRoadKm: boolean
): string {
  return useRoadKm && segment.road_km_name
    ? segment.road_km_name.replace(/^.*\skm\s*/i, 'km ')
    : `S${segment.segment_index}`
}

const METRIC_META: Record<MetricKey, { label: string; stroke: string }> = {
  icm: {
    label: 'ICM (Geral)',
    stroke: 'var(--chart-2)',
  },
  ip: {
    label: 'IP (Pavimento)',
    stroke: 'var(--chart-1)',
  },
  ic: {
    label: 'IC (Conservação)',
    stroke: 'var(--chart-3)',
  },
}

interface ChartDatum extends Record<string, unknown> {
  id: number
  date: Date
  index: number
  label: string
  shortLabel: string
  segmentIndex: number
  icm: number
  ip: number
  ic: number
  condition: ConditionKey
  conditionColor: string
}

function dateToIndex(date: Date, maxIndex: number): number {
  const idx = Math.round((date.getTime() - EPOCH_MS) / DAY_MS)
  return Math.max(0, Math.min(maxIndex, idx))
}

function indexToDate(index: number): Date {
  return new Date(EPOCH_MS + index * DAY_MS)
}

export function TripIcmChart({
  tripId,
  segments,
  isLoading,
  isError,
  error,
  useRoadKm,
  onRetry,
  actions,
}: TripIcmChartProps) {
  const [metric, setMetric] = useState<MetricKey>('icm')
  const [rawBrushSelection, setRawBrushSelection] =
    useState<ChartBrushSelection | null>(null)
  const [brushKey, setBrushKey] = useState(0)
  const [presetInitialSelection, setPresetInitialSelection] =
    useState<ChartBrushSelection | null>(null)
  const [selectedSegment, setSelectedSegment] =
    useState<SelectedIcmSegment | null>(null)
  const brushContainerRef = useRef<HTMLDivElement | null>(null)
  const brushPointerDownXRef = useRef<number | null>(null)
  const chartContainerRef = useRef<HTMLDivElement | null>(null)
  const chartPointerDownRef = useRef<{ x: number; y: number } | null>(null)

  const counts = useMemo(() => {
    const result: Record<ConditionKey, number> = {
      Bom: 0,
      Regular: 0,
      Ruim: 0,
      Péssimo: 0,
    }
    for (const s of segments) {
      result[getCondition(s.icm ?? 0).key] += 1
    }
    return result
  }, [segments])

  const chartData = useMemo<ChartDatum[]>(() => {
    return segments.map((segment, index) => {
      const icm = Number((segment.icm ?? 0).toFixed(1))
      const condition = getCondition(icm)
      return {
        id: segment.id,
        date: indexToDate(index),
        index,
        label: getSegmentLabel(segment, useRoadKm),
        shortLabel: getShortSegmentLabel(segment, useRoadKm),
        segmentIndex: segment.segment_index,
        icm,
        ip: Number((segment.ip ?? 0).toFixed(1)),
        ic: Number((segment.ic ?? 0).toFixed(1)),
        condition: condition.key,
        conditionColor: condition.color,
      }
    })
  }, [segments, useRoadKm])

  const xLabels = useMemo(
    () => chartData.map((d) => d.shortLabel),
    [chartData]
  )

  const maxIndex = Math.max(0, chartData.length - 1)
  const enableBrush = chartData.length > BRUSH_ENABLE_THRESHOLD
  const activeStroke = METRIC_META[metric].stroke

  // Derive clamped brush selection directly from data length so it stays valid on data changes.
  // Defaults to the first 60 segments on dense trips so the slider window is immediately visible.
  const brushSelection = useMemo<ChartBrushSelection | null>(() => {
    if (!enableBrush || chartData.length === 0) return null
    if (!rawBrushSelection) {
      const defaultEnd =
        chartData.length > DEFAULT_BRUSH_WINDOW
          ? DEFAULT_BRUSH_WINDOW - 1
          : maxIndex
      return { start: indexToDate(0), end: indexToDate(defaultEnd) }
    }
    const startIdx = dateToIndex(rawBrushSelection.start, maxIndex)
    const endIdx = Math.max(
      startIdx + 1,
      dateToIndex(rawBrushSelection.end, maxIndex)
    )
    const clampedEnd = Math.min(maxIndex, endIdx)
    const clampedStart = Math.max(0, Math.min(startIdx, clampedEnd - 1))
    return { start: indexToDate(clampedStart), end: indexToDate(clampedEnd) }
  }, [enableBrush, chartData.length, rawBrushSelection, maxIndex])

  const rangeStart = brushSelection
    ? dateToIndex(brushSelection.start, maxIndex)
    : 0
  const rangeEnd = brushSelection
    ? dateToIndex(brushSelection.end, maxIndex)
    : maxIndex
  const visibleCount = chartData.length > 0 ? rangeEnd - rangeStart + 1 : 0
  const isZoomed = enableBrush && (rangeStart > 0 || rangeEnd < maxIndex)

  const defaultInitialSelection = useMemo<ChartBrushSelection | null>(() => {
    if (!enableBrush || chartData.length === 0) return null
    const defaultEnd =
      chartData.length > DEFAULT_BRUSH_WINDOW
        ? DEFAULT_BRUSH_WINDOW - 1
        : maxIndex
    return { start: indexToDate(0), end: indexToDate(defaultEnd) }
  }, [enableBrush, chartData.length, maxIndex])

  // Passed to ChartBrush's initialSelection (only remounted when preset/pan buttons are clicked via brushKey)
  const activeInitialSelection =
    presetInitialSelection ?? defaultInitialSelection

  const handleBrushChange = useCallback(
    (selection: ChartBrushSelection | null) => {
      // Ignore collapsed/null selections (simple clicks) so they never reset to full range;
      // only the "Tudo" button expands back to the entire trip.
      if (!selection) return
      setRawBrushSelection(selection)
    },
    []
  )

  const handleBrushContainerPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      brushPointerDownXRef.current = event.clientX
    },
    []
  )

  const handleBrushContainerPointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const startX = brushPointerDownXRef.current
      brushPointerDownXRef.current = null
      if (startX === null) return

      // Treat movements under 5px as a simple click: keep the current span and center on that point
      if (Math.abs(event.clientX - startX) >= 5) return
      const el = brushContainerRef.current
      if (!el || maxIndex <= 0) return

      const rect = el.getBoundingClientRect()
      const plotLeft = rect.left + 8
      const plotWidth = Math.max(1, rect.width - 16)
      const ratio = Math.max(0, Math.min(1, (event.clientX - plotLeft) / plotWidth))
      const clickedIndex = Math.round(ratio * maxIndex)

      const span = rangeEnd - rangeStart
      const half = Math.floor(span / 2)
      const nextStart = Math.max(
        0,
        Math.min(maxIndex - span, clickedIndex - half)
      )
      const next: ChartBrushSelection = {
        start: indexToDate(nextStart),
        end: indexToDate(nextStart + span),
      }
      setRawBrushSelection(next)
      setPresetInitialSelection(next)
      setBrushKey((k) => k + 1)
    },
    [maxIndex, rangeStart, rangeEnd]
  )

  const handlePresetWindow = useCallback(
    (size: number | 'all') => {
      const next: ChartBrushSelection =
        size === 'all' || size >= chartData.length
          ? { start: indexToDate(0), end: indexToDate(maxIndex) }
          : (() => {
              const center = isZoomed
                ? Math.round((rangeStart + rangeEnd) / 2)
                : Math.floor(size / 2)
              const half = Math.floor(size / 2)
              const start = Math.max(
                0,
                Math.min(maxIndex - size + 1, center - half)
              )
              const end = Math.min(maxIndex, start + size - 1)
              return { start: indexToDate(start), end: indexToDate(end) }
            })()
      setRawBrushSelection(next)
      setPresetInitialSelection(next)
      setBrushKey((k) => k + 1)
    },
    [chartData.length, isZoomed, rangeStart, rangeEnd, maxIndex]
  )

  const handlePan = useCallback(
    (direction: -1 | 1) => {
      const span = rangeEnd - rangeStart
      const step = Math.max(10, Math.round(span * 0.5))
      const nextStart = Math.max(
        0,
        Math.min(maxIndex - span, rangeStart + direction * step)
      )
      const next: ChartBrushSelection = {
        start: indexToDate(nextStart),
        end: indexToDate(nextStart + span),
      }
      setRawBrushSelection(next)
      setPresetInitialSelection(next)
      setBrushKey((k) => k + 1)
    },
    [rangeStart, rangeEnd, maxIndex]
  )

  const xDomain = useMemo<[Date, Date] | undefined>(() => {
    if (!enableBrush || !brushSelection) return undefined
    return [brushSelection.start, brushSelection.end]
  }, [enableBrush, brushSelection])

  const firstLabel = chartData[0]?.shortLabel ?? ''
  const lastLabel = chartData[maxIndex]?.shortLabel ?? ''
  const rangeStartLabel = chartData[rangeStart]?.shortLabel ?? ''
  const rangeEndLabel = chartData[rangeEnd]?.shortLabel ?? ''

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <CardTitle className="text-base font-semibold tracking-tight">
            Perfil por quilômetro
          </CardTitle>
          <CardDescription className="text-xs">
            Evolução contínua de ICM, IP e IC ao longo da viagem em trechos de 1
            km.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <div
            role="group"
            aria-label="Métrica do gráfico"
            className="inline-flex h-8 shrink-0 items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-transparent"
          >
            {(['icm', 'ip', 'ic'] as const).map((key) => {
              const isActive = metric === key
              const meta = METRIC_META[key]
              return (
                <button
                  key={key}
                  type="button"
                  title={meta.label}
                  aria-pressed={isActive}
                  onClick={() => setMetric(key)}
                  className={cn(
                    'inline-flex h-full cursor-pointer items-center justify-center gap-1.5 px-3 text-xs font-medium uppercase transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
                    isActive
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-1.5 rounded-full',
                      !isActive && 'opacity-50'
                    )}
                    style={{ backgroundColor: meta.stroke }}
                  />
                  {key}
                </button>
              )
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {isError ? (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {getApiErrorMessage(
                  error,
                  'Não foi possível carregar os dados de ICM.'
                )}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                <RefreshCw data-icon="inline-start" />
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        ) : isLoading ? (
          <>
            <Skeleton className="h-2.5 w-full rounded-full" />
            <Skeleton className="h-80 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </>
        ) : segments.length === 0 ? (
          <div className="flex h-60 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-center">
            <p className="text-sm font-medium text-foreground">
              Nenhum segmento ICM disponível
            </p>
            <p className="text-xs text-muted-foreground">
              Os índices aparecerão aqui assim que o cálculo de ICM for
              concluído.
            </p>
          </div>
        ) : (
          <>
            {/* Compact DNIT distribution bar + legend */}
            <div className="flex flex-col gap-2">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                {CONDITION_ORDER.map((key) => {
                  const count = counts[key]
                  if (count === 0) return null
                  const pct = (count / segments.length) * 100
                  return (
                    <div
                      key={key}
                      className={cn('h-full', CONDITION_STYLES[key].dotClass)}
                      style={{ width: `${pct}%` }}
                      title={`${CONDITION_STYLES[key].label}: ${count} seg. (${Math.round(pct)}%)`}
                    />
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {CONDITION_ORDER.map((key) => {
                  const style = CONDITION_STYLES[key]
                  const count = counts[key]
                  const pct = Math.round((count / segments.length) * 100)
                  return (
                    <span
                      key={key}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums',
                        style.pillClass
                      )}
                    >
                      <span
                        className={cn('size-1.5 rounded-full', style.dotClass)}
                      />
                      {style.label} {style.range}
                      <span className="opacity-70">· {pct}%</span>
                    </span>
                  )
                })}
              </div>
            </div>

            {/* Main Continuous Area/Line Profile */}
            <div
              ref={chartContainerRef}
              className="h-80 w-full cursor-pointer"
              onPointerDown={(e) => {
                chartPointerDownRef.current = { x: e.clientX, y: e.clientY }
              }}
              onPointerUp={(e) => {
                const start = chartPointerDownRef.current
                chartPointerDownRef.current = null
                if (!start || chartData.length === 0) return
                // Ignore drags
                if (
                  Math.abs(e.clientX - start.x) > 6 ||
                  Math.abs(e.clientY - start.y) > 6
                ) {
                  return
                }
                const el = chartContainerRef.current
                if (!el) return
                const rect = el.getBoundingClientRect()
                const plotLeft = rect.left + 42
                const plotRight = rect.right - 20
                const plotTop = rect.top + 16
                const plotBottom = rect.bottom - 40
                if (
                  e.clientX < plotLeft ||
                  e.clientX > plotRight ||
                  e.clientY < plotTop ||
                  e.clientY > plotBottom
                ) {
                  return
                }
                const plotWidth = Math.max(1, plotRight - plotLeft)
                const ratio = (e.clientX - plotLeft) / plotWidth
                const clickedIdx = Math.max(
                  rangeStart,
                  Math.min(
                    rangeEnd,
                    rangeStart + Math.round(ratio * (rangeEnd - rangeStart))
                  )
                )
                const seg = chartData[clickedIdx]
                if (seg) {
                  const style = CONDITION_STYLES[seg.condition]
                  setSelectedSegment({
                    id: seg.id,
                    segmentIndex: seg.segmentIndex,
                    label: seg.label,
                    icm: seg.icm,
                    ip: seg.ip,
                    ic: seg.ic,
                    condition: seg.condition,
                    conditionDotClass: style.dotClass,
                    conditionPillClass: style.pillClass,
                  })
                }
              }}
            >
              <AreaChart
                data={chartData}
                xDomain={xDomain}
                xDomainSlotCount={enableBrush ? chartData.length : undefined}
                revealSignature={metric}
                aspectRatio="auto"
                className="h-full w-full"
                margin={{ top: 16, right: 20, bottom: 40, left: 42 }}
              >
                <Grid
                  horizontal
                  numTicksRows={5}
                  fadeHorizontal={false}
                  highlightRowValues={
                    metric === 'icm' ? [0, 30, 50, 70] : [0]
                  }
                  highlightRowStroke="var(--border)"
                />
                <Area
                  dataKey={metric}
                  fill={activeStroke}
                  stroke={activeStroke}
                  fillOpacity={0.2}
                  strokeWidth={visibleCount > 200 ? 1.5 : 2}
                  curve={curveLinear}
                  showMarkers={visibleCount <= 80}
                  markers={{
                    radius: 3.5,
                    strokeWidth: 0,
                    fadeOnHover: true,
                  }}
                />
                <YAxis numTicks={5} formatLargeNumbers={false} />
                <XAxis
                  numTicks={{ base: 4, sm: 6, lg: 8 }}
                  labels={xLabels}
                  tickMode="data"
                  tickerHalfWidth={46}
                />
                <ChartTooltip
                  dateLabels={xLabels}
                  dotColor={(point) =>
                    metric === 'icm'
                      ? String(point.conditionColor ?? activeStroke)
                      : activeStroke
                  }
                  content={({ point }) => {
                    const row = point as ChartDatum | undefined
                    if (!row) return null
                    return (
                      <div className="min-w-52">
                        <TooltipHeader className="flex items-center justify-between gap-4">
                          <span className="truncate">{row.label}</span>
                          <span className="shrink-0 font-normal text-chart-tooltip-muted text-xs tabular-nums">
                            #{row.segmentIndex}
                          </span>
                        </TooltipHeader>
                        <div className="space-y-2 px-3.5 py-3 text-sm">
                          <div className="flex items-center justify-between gap-6">
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: row.conditionColor }}
                              />
                              <span className="truncate text-chart-tooltip-muted">
                                ICM ({row.condition})
                              </span>
                            </span>
                            <span
                              className={cn(
                                'text-right font-mono tabular-nums',
                                metric === 'icm'
                                  ? 'font-medium text-chart-tooltip-foreground'
                                  : 'text-chart-tooltip-muted'
                              )}
                            >
                              {row.icm.toFixed(1)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: METRIC_META.ip.stroke }}
                              />
                              <span className="truncate text-chart-tooltip-muted">
                                IP (Pavimento)
                              </span>
                            </span>
                            <span
                              className={cn(
                                'text-right font-mono tabular-nums',
                                metric === 'ip'
                                  ? 'font-medium text-chart-tooltip-foreground'
                                  : 'text-chart-tooltip-muted'
                              )}
                            >
                              {row.ip.toFixed(1)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-6">
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: METRIC_META.ic.stroke }}
                              />
                              <span className="truncate text-chart-tooltip-muted">
                                IC (Conservação)
                              </span>
                            </span>
                            <span
                              className={cn(
                                'text-right font-mono tabular-nums',
                                metric === 'ic'
                                  ? 'font-medium text-chart-tooltip-foreground'
                                  : 'text-chart-tooltip-muted'
                              )}
                            >
                              {row.ic.toFixed(1)}
                            </span>
                          </div>
                        </div>
                        <div className="border-t px-3.5 py-2 text-[11px] text-chart-tooltip-muted">
                          Clique no ponto para ver imagens e ações
                        </div>
                      </div>
                    )
                  }}
                />
              </AreaChart>
            </div>

            {/* Intuitive Brush Zoom Navigation Bar */}
            {enableBrush && (
              <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-medium text-foreground tabular-nums">
                      Trecho: {rangeStartLabel} – {rangeEndLabel}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      ({visibleCount} de {chartData.length} seg.)
                    </span>
                    <span className="hidden text-muted-foreground md:inline">
                      · Arraste as bordas ou o bloco destacado
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Tamanho do trecho"
                      className="inline-flex h-7 shrink-0 items-center divide-x divide-border overflow-hidden rounded-lg border border-border bg-background/40"
                    >
                      {chartData.length > 50 && (
                        <button
                          type="button"
                          aria-pressed={visibleCount <= 55 && isZoomed}
                          onClick={() => handlePresetWindow(50)}
                          className={cn(
                            'inline-flex h-full cursor-pointer items-center justify-center px-2.5 text-xs font-medium transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
                            visibleCount <= 55 && isZoomed
                              ? 'bg-muted text-foreground'
                              : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                          )}
                        >
                          50 km
                        </button>
                      )}
                      {chartData.length > 100 && (
                        <button
                          type="button"
                          aria-pressed={
                            visibleCount > 55 && visibleCount <= 110 && isZoomed
                          }
                          onClick={() => handlePresetWindow(100)}
                          className={cn(
                            'inline-flex h-full cursor-pointer items-center justify-center px-2.5 text-xs font-medium transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
                            visibleCount > 55 && visibleCount <= 110 && isZoomed
                              ? 'bg-muted text-foreground'
                              : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                          )}
                        >
                          100 km
                        </button>
                      )}
                      <button
                        type="button"
                        aria-pressed={!isZoomed}
                        onClick={() => handlePresetWindow('all')}
                        className={cn(
                          'inline-flex h-full cursor-pointer items-center justify-center px-2.5 text-xs font-medium transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
                          !isZoomed
                            ? 'bg-muted text-foreground'
                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                        )}
                      >
                        Tudo
                      </button>
                    </div>

                    {isZoomed && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Navegar para o trecho anterior"
                          disabled={rangeStart === 0}
                          onClick={() => handlePan(-1)}
                        >
                          <ChevronLeft />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Navegar para o próximo trecho"
                          disabled={rangeEnd >= maxIndex}
                          onClick={() => handlePan(1)}
                        >
                          <ChevronRight />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  ref={brushContainerRef}
                  onPointerDown={handleBrushContainerPointerDown}
                  onPointerUp={handleBrushContainerPointerUp}
                  className="h-14 w-full overflow-hidden rounded-md border bg-background/60"
                >
                  <AreaChart
                    data={chartData}
                    aspectRatio="auto"
                    className="h-full w-full"
                    margin={{ top: 6, right: 8, bottom: 6, left: 8 }}
                    animationDuration={400}
                  >
                    <Area
                      dataKey={metric}
                      fill={activeStroke}
                      stroke={activeStroke}
                      fillOpacity={0.22}
                      strokeWidth={1.25}
                      curve={curveLinear}
                      showHighlight={false}
                    />
                    <ChartBrush
                      key={brushKey}
                      disableSelect
                      initialSelection={activeInitialSelection ?? undefined}
                      onSelectionChange={handleBrushChange}
                      selectedBoxStyle={{
                        fill: activeStroke,
                        fillOpacity: 0.08,
                        stroke: activeStroke,
                        strokeWidth: 1.5,
                      }}
                    />
                  </AreaChart>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                  <span>{firstLabel}</span>
                  <span>{lastLabel}</span>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>

      <SegmentImagesDialog
        tripId={tripId}
        segment={selectedSegment}
        open={selectedSegment !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSegment(null)
        }}
      />
    </Card>
  )
}
