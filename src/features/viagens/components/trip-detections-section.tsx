import { useMemo, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import {
  Legend,
  LegendItem,
  LegendLabel,
  LegendMarker,
  LegendProgress,
  LegendValue,
} from '@/components/charts/legend'
import { Ring } from '@/components/charts/ring'
import { RingCenter } from '@/components/charts/ring-center'
import { RingChart } from '@/components/charts/ring-chart'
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
import type { Detection, DetectionDiscipline } from '../types'

interface TripDetectionsSectionProps {
  detections: Detection[]
  isLoading: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
}

const DISCIPLINE_ORDER: DetectionDiscipline[] = [
  'vertical',
  'horizontal',
  'pavement',
]

const DISCIPLINE_LABELS: Record<DetectionDiscipline, string> = {
  vertical: 'Sinalização Vertical',
  horizontal: 'Sinalização Horizontal',
  pavement: 'Pavimento',
  icm: 'Segmentos ICM',
  drainage: 'Drenagem',
  vegetation: 'Vegetação',
}

const DISCIPLINE_COLORS: Record<DetectionDiscipline, string> = {
  vertical: 'var(--chart-1)',
  horizontal: 'var(--chart-2)',
  pavement: 'var(--chart-3)',
  icm: 'var(--chart-4)',
  drainage: 'var(--chart-2)',
  vegetation: 'var(--chart-3)',
}

type QualityKey = 'Boa' | 'Média' | 'Ruim'

const QUALITY_ORDER: QualityKey[] = ['Boa', 'Média', 'Ruim']

const QUALITY_ALIASES: Record<string, QualityKey> = {
  BOA: 'Boa',
  BOM: 'Boa',
  MEDIA: 'Média',
  RUIM: 'Ruim',
}

const QUALITY_STYLES: Record<
  QualityKey,
  { dot: string; bar: string; text: string }
> = {
  Boa: {
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
  Média: {
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
  },
  Ruim: {
    dot: 'bg-rose-500',
    bar: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-400',
  },
}

export function TripDetectionsSection({
  detections,
  isLoading,
  isError,
  error,
  onRetry,
}: TripDetectionsSectionProps) {
  const [ringHover, setRingHover] = useState<number | null>(null)

  const analytics = useMemo(() => {
    const counts: Record<DetectionDiscipline, number> = {
      vertical: 0,
      horizontal: 0,
      pavement: 0,
      icm: 0,
      drainage: 0,
      vegetation: 0,
    }
    const classCounts = new Map<
      string,
      { count: number; discipline: DetectionDiscipline }
    >()
    const qualityCounts = new Map<QualityKey, number>()

    for (const det of detections) {
      if (det.discipline in counts) {
        counts[det.discipline] += 1
      }

      const className = det.className?.trim()
      if (className) {
        const existing = classCounts.get(className)
        if (existing) {
          existing.count += 1
        } else {
          classCounts.set(className, { count: 1, discipline: det.discipline })
        }
      }

      if (det.quality) {
        const mapped = QUALITY_ALIASES[det.quality.toUpperCase()]
        if (mapped) {
          qualityCounts.set(mapped, (qualityCounts.get(mapped) ?? 0) + 1)
        }
      }
    }

    const topClasses = Array.from(classCounts.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 8)
      .map(([name, info]) => ({
        name,
        value: info.count,
        color: DISCIPLINE_COLORS[info.discipline] ?? 'var(--chart-1)',
        disciplineLabel: DISCIPLINE_LABELS[info.discipline] ?? info.discipline,
      }))

    const maxClassCount = topClasses[0]?.value ?? 1

    const disciplineData = DISCIPLINE_ORDER.map((discipline) => ({
      discipline,
      label: DISCIPLINE_LABELS[discipline],
      value: counts[discipline],
      maxValue: Math.max(detections.length, 1),
      color: DISCIPLINE_COLORS[discipline],
    }))

    const totalQuality = Array.from(qualityCounts.values()).reduce(
      (sum, v) => sum + v,
      0
    )

    return {
      total: detections.length,
      topClasses,
      maxClassCount,
      disciplineData,
      qualityCounts,
      totalQuality,
    }
  }, [detections])

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {getApiErrorMessage(
              error,
              'Não foi possível carregar as detecções da viagem.'
            )}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw data-icon="inline-start" />
            Tentar novamente
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Skeleton className="h-96 rounded-xl lg:col-span-7" />
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    )
  }

  if (analytics.total === 0) {
    return null
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Ranked Top Classes */}
      <Card className="lg:col-span-7">
        <CardHeader className="flex flex-col gap-0.5">
          <CardTitle className="text-base font-semibold tracking-tight">
            Principais classes detectadas
          </CardTitle>
          <CardDescription className="text-xs">
            Ranking das 8 ocorrências mais frequentes nesta viagem.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {analytics.topClasses.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
              Sem classes classificadas para esta viagem.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {analytics.topClasses.map((item, idx) => {
                const barPct = (item.value / analytics.maxClassCount) * 100
                const sharePct = Math.round(
                  (item.value / analytics.total) * 100
                )
                return (
                  <div key={item.name} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-4 shrink-0 font-mono text-muted-foreground tabular-nums">
                          {idx + 1}.
                        </span>
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                          title={item.disciplineLabel}
                        />
                        <span
                          className="truncate font-medium text-foreground"
                          title={item.name}
                        >
                          {item.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="font-mono font-semibold text-foreground">
                          {item.value.toLocaleString('pt-BR')}
                        </span>
                        <span className="w-9 text-right text-muted-foreground">
                          {sharePct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Right stacked column: Discipline Ring + Quality breakdown */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <Card>
          <CardHeader className="flex flex-col gap-0.5">
            <CardTitle className="text-base font-semibold tracking-tight">
              Por disciplina
            </CardTitle>
            <CardDescription className="text-xs">
              Proporção das detecções entre sinalização e pavimento.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="flex h-40 w-40 shrink-0 items-center justify-center">
              <RingChart
                data={analytics.disciplineData}
                size={156}
                strokeWidth={11}
                ringGap={6}
                baseInnerRadius={34}
                hoveredIndex={ringHover}
                onHoverChange={setRingHover}
              >
                {analytics.disciplineData.map((item, idx) => (
                  <Ring key={item.discipline} index={idx} />
                ))}
                <RingCenter defaultLabel="Total" />
              </RingChart>
            </div>

            <Legend
              items={analytics.disciplineData.map((d) => ({
                label: d.label,
                value: d.value,
                maxValue: d.maxValue,
                color: d.color,
              }))}
              hoveredIndex={ringHover}
              onHoverChange={setRingHover}
              className="w-full min-w-0 flex-1 gap-1.5 border-0 bg-transparent p-0 shadow-none"
            >
              <LegendItem className="flex flex-col gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/50">
                <div className="flex items-center gap-2 text-xs">
                  <LegendMarker />
                  <LegendLabel className="flex-1 truncate font-medium text-foreground" />
                  <LegendValue className="font-mono text-muted-foreground tabular-nums" />
                </div>
                <LegendProgress />
              </LegendItem>
            </Legend>
          </CardContent>
        </Card>

        <Card className="flex-1">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-semibold tracking-tight">
                Qualidade das detecções
              </CardTitle>
              <CardDescription className="text-xs">
                Distribuição dos registros avaliados.
              </CardDescription>
            </div>
            {analytics.totalQuality > 0 && (
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {analytics.totalQuality.toLocaleString('pt-BR')} avaliadas
              </span>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {analytics.totalQuality === 0 ? (
              <div className="flex h-28 items-center justify-center rounded-lg border border-dashed text-center text-xs text-muted-foreground">
                Nenhuma detecção com qualidade avaliada.
              </div>
            ) : (
              <>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  {QUALITY_ORDER.map((quality) => {
                    const count = analytics.qualityCounts.get(quality) ?? 0
                    if (count === 0) return null
                    const pct = (count / analytics.totalQuality) * 100
                    return (
                      <div
                        key={quality}
                        className={cn('h-full', QUALITY_STYLES[quality].bar)}
                        style={{ width: `${pct}%` }}
                        title={`${quality}: ${count} (${Math.round(pct)}%)`}
                      />
                    )
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {QUALITY_ORDER.map((quality) => {
                    const count = analytics.qualityCounts.get(quality) ?? 0
                    const pct =
                      analytics.totalQuality > 0
                        ? Math.round((count / analytics.totalQuality) * 100)
                        : 0
                    const styles = QUALITY_STYLES[quality]
                    return (
                      <div
                        key={quality}
                        className="flex flex-col gap-0.5 rounded-lg bg-muted/40 px-3 py-2"
                      >
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span
                            className={cn('size-2 rounded-full', styles.dot)}
                          />
                          {quality}
                        </span>
                        <span className="font-mono text-base font-semibold tracking-tight tabular-nums">
                          {count.toLocaleString('pt-BR')}
                        </span>
                        <span className={cn('text-xs font-medium tabular-nums', styles.text)}>
                          {pct}%
                        </span>
                      </div>
                    )
                  })}
                </div>

                {analytics.total > analytics.totalQuality && (
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {(analytics.total - analytics.totalQuality).toLocaleString(
                      'pt-BR'
                    )}{' '}
                    sem avaliação de qualidade (
                    {Math.round(
                      ((analytics.total - analytics.totalQuality) /
                        analytics.total) *
                        100
                    )}
                    % do total).
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
