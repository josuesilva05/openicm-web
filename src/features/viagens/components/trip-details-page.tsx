import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FolderOpen,
  MapPin,
  RefreshCw,
} from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/reui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getApiErrorMessage } from '@/lib/api'
import { fetchTripIcmDetail } from '../api/trip-gopro.api'
import {
  useTrip,
  useTripDetections,
  useTripIcm,
} from '../hooks/use-trip-details'
import {
  exportKmReport,
  writeDetailReportSheet,
} from '../utils/export-trip-reports'
import { TripDetectionsSection } from './trip-detections-section'
import { TripFilesTable } from './trip-files-table'
import { TripIcmChart } from './trip-icm-chart'
import { TripMapSection } from './trip-map-section'

interface TripDetailsPageProps {
  tripId: number
}

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormatter.format(date).replace(' de ', ' ')
}

function getIcmConditionBadge(icm: number): {
  label: string
  variant: BadgeProps['variant']
} {
  if (icm < 30) return { label: 'Bom', variant: 'success-light' }
  if (icm <= 50) return { label: 'Regular', variant: 'warning-light' }
  if (icm < 70) return { label: 'Ruim', variant: 'warning-light' }
  return { label: 'Péssimo', variant: 'destructive-light' }
}

function getConfidenceBadge(avgPct: number): {
  label: string
  variant: BadgeProps['variant']
} {
  if (avgPct >= 75) return { label: 'Alta', variant: 'success-light' }
  if (avgPct >= 50) return { label: 'Moderada', variant: 'warning-light' }
  return { label: 'Baixa', variant: 'destructive-light' }
}

export function TripDetailsPage({ tripId }: TripDetailsPageProps) {
  const [useRoadKm, setUseRoadKm] = useState(false)
  const [exportingDetail, setExportingDetail] = useState<number | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const tripQuery = useTrip(tripId)
  const icmQuery = useTripIcm(tripId)
  const detectionsQuery = useTripDetections(tripId)

  const trip = tripQuery.data
  const icmSegments = useMemo(() => icmQuery.data ?? [], [icmQuery.data])
  const detections = useMemo(
    () => detectionsQuery.data ?? [],
    [detectionsQuery.data]
  )

  const handleExportDetail = async (segmentMeters: 20 | 100) => {
    if (!tripId || exportingDetail !== null) return
    setExportError(null)
    setExportingDetail(segmentMeters)
    try {
      const detailSegments = await fetchTripIcmDetail(tripId, segmentMeters)
      writeDetailReportSheet(tripId, detailSegments, segmentMeters, useRoadKm)
    } catch (err) {
      setExportError(
        getApiErrorMessage(
          err,
          `Não foi possível exportar o relatório detalhado (${segmentMeters} m).`
        )
      )
    } finally {
      setExportingDetail(null)
    }
  }

  const icmSummary = useMemo(() => {
    if (icmSegments.length === 0) return null
    let icmSum = 0
    let ipSum = 0
    let icSum = 0
    let metersSum = 0
    let worstSeg = icmSegments[0]
    let maxIcm = -Infinity

    for (const s of icmSegments) {
      const icm = s.icm ?? 0
      icmSum += icm
      ipSum += s.ip ?? 0
      icSum += s.ic ?? 0
      metersSum += s.length_meters ?? 0
      if (icm > maxIcm) {
        maxIcm = icm
        worstSeg = s
      }
    }

    const count = icmSegments.length
    const avgIcm = icmSum / count
    const worstLabel =
      useRoadKm && worstSeg.road_km_name
        ? worstSeg.road_km_name
        : worstSeg.start_km_name || `Seg. ${worstSeg.segment_index}`

    return {
      avgIcm,
      avgIp: ipSum / count,
      avgIc: icSum / count,
      totalKm: metersSum / 1000,
      segmentCount: count,
      maxIcm,
      worstLabel,
      condition: getIcmConditionBadge(avgIcm),
    }
  }, [icmSegments, useRoadKm])

  const detectionSummary = useMemo(() => {
    if (detections.length === 0) return null
    let vertical = 0
    let horizontal = 0
    let pavement = 0
    let probSum = 0
    let probCount = 0
    let minProb = Infinity
    let maxProb = -Infinity

    for (const det of detections) {
      if (det.discipline === 'vertical') vertical += 1
      else if (det.discipline === 'horizontal') horizontal += 1
      else if (det.discipline === 'pavement') pavement += 1

      if (typeof det.prob === 'number' && !Number.isNaN(det.prob)) {
        probSum += det.prob
        probCount += 1
        if (det.prob < minProb) minProb = det.prob
        if (det.prob > maxProb) maxProb = det.prob
      }
    }

    const avgConfidence =
      probCount > 0 ? Math.round((probSum / probCount) * 100) : 0

    return {
      total: detections.length,
      vertical,
      horizontal,
      pavement,
      avgConfidence,
      minConfidence: probCount > 0 ? Math.round(minProb * 100) : 0,
      maxConfidence: probCount > 0 ? Math.round(maxProb * 100) : 0,
      confidenceBadge: getConfidenceBadge(avgConfidence),
    }
  }, [detections])

  const bothEmpty =
    !icmQuery.isLoading &&
    !detectionsQuery.isLoading &&
    !icmQuery.isError &&
    !detectionsQuery.isError &&
    icmSegments.length === 0 &&
    detections.length === 0

  const kpiLoading = icmQuery.isLoading || detectionsQuery.isLoading

  const exportMenu =
    icmSegments.length > 0 ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={exportingDetail !== null}
          >
            {exportingDetail !== null ? (
              <RefreshCw data-icon="inline-start" className="animate-spin" />
            ) : (
              <Download data-icon="inline-start" />
            )}
            {exportingDetail !== null
              ? `Gerando (${exportingDetail} m)...`
              : 'Exportar'}
            <ChevronDown data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Relatórios Excel</DropdownMenuLabel>
          <DropdownMenuItem
            onClick={() => exportKmReport(tripId, icmSegments, useRoadKm)}
          >
            <FileSpreadsheet />
            Resumo por quilômetro
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={exportingDetail !== null}
            onClick={() => handleExportDetail(20)}
          >
            <FileSpreadsheet />
            Detalhado (trechos de 20 m)
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={exportingDetail !== null}
            onClick={() => handleExportDetail(100)}
          >
            <FileSpreadsheet />
            Detalhado (trechos de 100 m)
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={useRoadKm}
            onCheckedChange={(checked) => setUseRoadKm(checked === true)}
          >
            Usar km da rodovia
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null

  return (
    <Tabs defaultValue="dashboard" className="flex w-full flex-1 flex-col gap-4 p-4">
      {/* Compact Header with page-selection pill on the right */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="outline"
            size="icon-sm"
            asChild
            aria-label="Voltar para viagens"
          >
            <Link to="/viagens">
              <ArrowLeft />
            </Link>
          </Button>

          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight tabular-nums">
                Viagem #{tripId}
              </h1>
              {trip?.dealership?.name && (
                <Badge variant="outline">
                  {trip.dealership.name}
                  {trip.dealership.state ? ` · ${trip.dealership.state}` : ''}
                </Badge>
              )}
            </div>

            {tripQuery.isLoading ? (
              <Skeleton className="h-4 w-56" />
            ) : trip ? (
              <p className="truncate text-xs text-muted-foreground">
                {trip.starting_city || '—'} → {trip.ending_city || '—'}
                {trip.timestamp ? ` · ${formatDateTime(trip.timestamp)}` : ''}
              </p>
            ) : null}
          </div>
        </div>

        <TabsList className="inline-flex h-8 w-fit max-w-full shrink-0 divide-x divide-border overflow-hidden rounded-lg border border-border bg-transparent p-0">
          <TabsTrigger
            value="dashboard"
            className="h-full rounded-none border-0 px-3 py-0 text-xs font-medium whitespace-nowrap text-muted-foreground hover:bg-muted/50 hover:text-foreground data-active:bg-muted data-active:text-foreground data-active:shadow-none dark:data-active:bg-muted"
          >
            <BarChart3 aria-hidden="true" />
            Gráficos
          </TabsTrigger>
          <TabsTrigger
            value="map"
            className="h-full rounded-none border-0 px-3 py-0 text-xs font-medium whitespace-nowrap text-muted-foreground hover:bg-muted/50 hover:text-foreground data-active:bg-muted data-active:text-foreground data-active:shadow-none dark:data-active:bg-muted"
          >
            <MapPin aria-hidden="true" />
            Mapa
          </TabsTrigger>
          <TabsTrigger
            value="files"
            className="h-full rounded-none border-0 px-3 py-0 text-xs font-medium whitespace-nowrap text-muted-foreground hover:bg-muted/50 hover:text-foreground data-active:bg-muted data-active:text-foreground data-active:shadow-none dark:data-active:bg-muted"
          >
            <FolderOpen aria-hidden="true" />
            Arquivos
          </TabsTrigger>
        </TabsList>
      </header>

      {tripQuery.isError && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getApiErrorMessage(
                tripQuery.error,
                'Não foi possível carregar os detalhes desta viagem.'
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => tripQuery.refetch()}
            >
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {exportError && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{exportError}</AlertDescription>
        </Alert>
      )}

      {/* Tabs Content: Gráficos / Mapa / Arquivos */}
      <TabsContent value="dashboard" className="mt-0 flex flex-col gap-4">
          {bothEmpty ? (
            <Card>
              <CardContent>
                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-14 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Nenhum dado de detecção ou ICM encontrado
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Verifique a aba Arquivos para acompanhar o processamento dos
                    vídeos desta viagem.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Single unified 4-column KPI strip */}
              <Card className="p-0">
                {kpiLoading ? (
                  <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex flex-col gap-2 bg-card px-4 py-3.5"
                      >
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="h-7 w-20" />
                        <Skeleton className="h-3 w-36" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
                    {/* 1. ICM médio */}
                    <div className="flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-muted-foreground">
                          ICM médio
                        </span>
                        {icmSummary && (
                          <Badge variant={icmSummary.condition.variant}>
                            {icmSummary.condition.label}
                          </Badge>
                        )}
                      </div>
                      <span className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
                        {icmSummary ? icmSummary.avgIcm.toFixed(1) : '—'}
                      </span>
                      <span className="truncate text-xs text-muted-foreground tabular-nums">
                        {icmSummary
                          ? `IP ${icmSummary.avgIp.toFixed(1)} · IC ${icmSummary.avgIc.toFixed(1)}`
                          : 'Sem cálculo de ICM'}
                      </span>
                    </div>

                    {/* 2. Extensão avaliada */}
                    <div className="flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5">
                      <span className="truncate text-xs text-muted-foreground">
                        Extensão avaliada
                      </span>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
                          {icmSummary ? icmSummary.totalKm.toFixed(1) : '—'}
                        </span>
                        {icmSummary && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            km ({icmSummary.segmentCount} seg.)
                          </span>
                        )}
                      </div>
                      <span className="truncate text-xs text-muted-foreground tabular-nums">
                        {icmSummary
                          ? `Pior trecho: ${icmSummary.worstLabel} (${icmSummary.maxIcm.toFixed(1)})`
                          : 'Nenhum segmento disponível'}
                      </span>
                    </div>

                    {/* 3. Total de detecções */}
                    <div className="flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5">
                      <span className="truncate text-xs text-muted-foreground">
                        Detecções da IA
                      </span>
                      <span className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
                        {detectionSummary
                          ? detectionSummary.total.toLocaleString('pt-BR')
                          : '—'}
                      </span>
                      <span className="truncate text-xs text-muted-foreground tabular-nums">
                        {detectionSummary
                          ? `${detectionSummary.vertical.toLocaleString('pt-BR')} vert. · ${detectionSummary.horizontal.toLocaleString('pt-BR')} hor. · ${detectionSummary.pavement.toLocaleString('pt-BR')} pav.`
                          : 'Nenhuma detecção registrada'}
                      </span>
                    </div>

                    {/* 4. Confiança média */}
                    <div className="flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-muted-foreground">
                          Confiança média
                        </span>
                        {detectionSummary && (
                          <Badge
                            variant={detectionSummary.confidenceBadge.variant}
                          >
                            {detectionSummary.confidenceBadge.label}
                          </Badge>
                        )}
                      </div>
                      <span className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
                        {detectionSummary
                          ? `${detectionSummary.avgConfidence}%`
                          : '—'}
                      </span>
                      <span className="truncate text-xs text-muted-foreground tabular-nums">
                        {detectionSummary
                          ? `Faixa observada: ${detectionSummary.minConfidence}%–${detectionSummary.maxConfidence}%`
                          : 'Sem avaliação de confiança'}
                      </span>
                    </div>
                  </div>
                )}
              </Card>

              {/* Primary Chart Card (ICM / IP / IC profile) */}
              <TripIcmChart
                tripId={tripId}
                segments={icmSegments}
                isLoading={icmQuery.isLoading}
                isError={icmQuery.isError}
                error={icmQuery.error}
                useRoadKm={useRoadKm}
                onRetry={() => icmQuery.refetch()}
                actions={exportMenu}
              />

              {/* Balanced Detections Row */}
              <TripDetectionsSection
                detections={detections}
                isLoading={detectionsQuery.isLoading}
                isError={detectionsQuery.isError}
                error={detectionsQuery.error}
                onRetry={() => detectionsQuery.refetch()}
              />
            </>
          )}
        </TabsContent>

        {/* Mapa */}
        <TabsContent value="map" className="mt-0">
          <TripMapSection
            segments={icmSegments}
            detections={detections}
            isLoading={icmQuery.isLoading || detectionsQuery.isLoading}
            isError={icmQuery.isError || detectionsQuery.isError}
            error={icmQuery.error ?? detectionsQuery.error}
            useRoadKm={useRoadKm}
            onRetry={() => {
              icmQuery.refetch()
              detectionsQuery.refetch()
            }}
          />
        </TabsContent>

        {/* Arquivos */}
        <TabsContent value="files" className="mt-0">
          <TripFilesTable tripId={tripId} />
        </TabsContent>
    </Tabs>
  )
}
