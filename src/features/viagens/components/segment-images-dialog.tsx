import { useEffect, useMemo, useState, type WheelEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ImageOff,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Scan,
  SquareDashedMousePointer,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { fetchFrameImageBlob } from '@/features/anotacoes/api/annotations.api'
import {
  annotationsKeys,
  useFrameImageUrl,
} from '@/features/anotacoes/hooks/use-annotations'
import { cn } from '@/lib/utils'
import {
  useIcmSegmentDetails,
  useRecalculateSegmentIcm,
} from '../hooks/use-trip-details'

export interface SelectedIcmSegment {
  id: number
  segmentIndex: number
  label: string
  icm: number
  ip: number
  ic: number
  condition: string
  conditionDotClass: string
  conditionPillClass: string
}

interface SegmentImagesDialogProps {
  tripId: number
  segment: SelectedIcmSegment | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function SegmentImagesViewer({
  tripId,
  segment,
}: {
  tripId: number
  segment: SelectedIcmSegment
}) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [showDetections, setShowDetections] = useState(false)

  const queryClient = useQueryClient()
  const detailsQuery = useIcmSegmentDetails(segment.id)
  const recalculateMutation = useRecalculateSegmentIcm(tripId)
  const frameIds = useMemo(() => {
    const raw = detailsQuery.data?.frames_id ?? []
    const seen = new Set<number>()
    const unique: number[] = []
    for (const id of raw) {
      const num = Number(id)
      if (Number.isFinite(num) && num > 0 && !seen.has(num)) {
        seen.add(num)
        unique.push(num)
      }
    }
    return unique.sort((a, b) => a - b)
  }, [detailsQuery.data?.frames_id])
  const maxIndex = Math.max(0, frameIds.length - 1)
  const safeIndex = frameIds.length > 0 ? Math.min(currentIndex, maxIndex) : 0
  const activeFrameId = frameIds[safeIndex] ?? null
  const {
    imageUrl,
    isLoading: isImageLoading,
    isError: isImageError,
  } = useFrameImageUrl(activeFrameId, showDetections)

  // Prefetch adjacent images so prev/next navigation feels instant
  useEffect(() => {
    if (frameIds.length <= 1) return
    const neighbors = [frameIds[safeIndex + 1], frameIds[safeIndex - 1]].filter(
      (id): id is number => typeof id === 'number' && id > 0
    )
    for (const id of neighbors) {
      void queryClient.prefetchQuery({
        queryKey: annotationsKeys.frameImage(id, showDetections),
        queryFn: () => fetchFrameImageBlob(id, { detection: showDetections }),
        staleTime: 5 * 60 * 1000,
      })
    }
  }, [frameIds, safeIndex, showDetections, queryClient])

  // Slideshow playback
  useEffect(() => {
    if (!isPlaying || frameIds.length <= 1) return
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev >= frameIds.length - 1 ? 0 : prev + 1))
    }, 2000)
    return () => window.clearInterval(timer)
  }, [isPlaying, frameIds.length])

  // Keyboard shortcuts
  useEffect(() => {
    if (frameIds.length === 0) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return
      }
      if (e.key === 'ArrowLeft') {
        setIsPlaying(false)
        setCurrentIndex((prev) => Math.max(0, prev - 1))
      } else if (e.key === 'ArrowRight') {
        setIsPlaying(false)
        setCurrentIndex((prev) => Math.min(frameIds.length - 1, prev + 1))
      } else if (e.key === ' ' && frameIds.length > 1) {
        e.preventDefault()
        setIsPlaying((prev) => !prev)
      } else if (e.key === '0') {
        setZoom(1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [frameIds.length])

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!imageUrl) return
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15
    setZoom((prev) =>
      Math.max(1, Math.min(4, Number((prev * factor).toFixed(2))))
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <DialogHeader className="pr-8">
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle className="truncate">{segment.label}</DialogTitle>
          <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
            #{segment.segmentIndex}
          </span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  'inline-flex cursor-help items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
                  segment.conditionPillClass
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    segment.conditionDotClass
                  )}
                />
                {segment.condition}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Classificação DNIT do segmento
            </TooltipContent>
          </Tooltip>
        </div>
        <DialogDescription className="tabular-nums">
          {frameIds.length > 0
            ? `Foto ${safeIndex + 1} de ${frameIds.length}${activeFrameId ? ` · Frame #${activeFrameId}` : ''}`
            : 'Frames capturados neste segmento ICM'}
        </DialogDescription>
      </DialogHeader>

      <div
        onWheel={handleWheel}
        className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border bg-neutral-950/95"
      >
        {detailsQuery.isLoading || (isImageLoading && activeFrameId) ? (
          <Spinner className="size-6 text-white" />
        ) : frameIds.length === 0 ? (
          <div className="flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
            <ImageOff className="size-8 opacity-50" aria-hidden="true" />
            <span>Nenhum frame encontrado para este segmento.</span>
          </div>
        ) : isImageError || !imageUrl ? (
          <div className="flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
            <ImageOff className="size-8 opacity-50" aria-hidden="true" />
            <span>
              Não foi possível carregar a imagem do frame #{activeFrameId}.
            </span>
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={`Frame ${activeFrameId}`}
            draggable={false}
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="h-full w-full object-contain transition-transform duration-150 ease-out"
          />
        )}

        {frameIds.length > 1 && (
          <>
            <div className="absolute top-1/2 left-2 z-10 -translate-y-1/2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    aria-label="Imagem anterior"
                    disabled={safeIndex <= 0 && !isPlaying}
                    onClick={() => {
                      setIsPlaying(false)
                      setCurrentIndex((prev) => Math.max(0, prev - 1))
                    }}
                    className="opacity-90 shadow-md"
                  >
                    <ChevronLeft />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  Imagem anterior (←)
                </TooltipContent>
              </Tooltip>
            </div>

            <div className="absolute top-1/2 right-2 z-10 -translate-y-1/2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    aria-label="Próxima imagem"
                    disabled={safeIndex >= maxIndex && !isPlaying}
                    onClick={() => {
                      setIsPlaying(false)
                      setCurrentIndex((prev) => Math.min(maxIndex, prev + 1))
                    }}
                    className="opacity-90 shadow-md"
                  >
                    <ChevronRight />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">Próxima imagem (→)</TooltipContent>
              </Tooltip>
            </div>

            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-2.5 py-0.5 font-mono text-xs text-white backdrop-blur-xs tabular-nums">
              {safeIndex + 1} / {frameIds.length}
            </div>
          </>
        )}
      </div>

      {/* Viewer Controls: timeline slider + playback + zoom */}
      {frameIds.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 px-3 py-2">
          {frameIds.length > 1 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <input
                  type="range"
                  min={0}
                  max={maxIndex}
                  value={safeIndex}
                  aria-label="Selecionar imagem do segmento"
                  onChange={(e) => {
                    setIsPlaying(false)
                    setCurrentIndex(Number(e.target.value))
                  }}
                  className="h-1.5 w-full cursor-pointer accent-primary"
                />
              </TooltipTrigger>
              <TooltipContent side="top">
                Arraste para pular para outra foto
              </TooltipContent>
            </Tooltip>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Navigation & Playback */}
            <div className="flex items-center gap-0.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Primeira imagem"
                    disabled={safeIndex <= 0}
                    onClick={() => {
                      setIsPlaying(false)
                      setCurrentIndex(0)
                    }}
                  >
                    <ChevronsLeft />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Primeira imagem</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Imagem anterior"
                    disabled={safeIndex <= 0}
                    onClick={() => {
                      setIsPlaying(false)
                      setCurrentIndex((prev) => Math.max(0, prev - 1))
                    }}
                  >
                    <ChevronLeft />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Imagem anterior (←)</TooltipContent>
              </Tooltip>

              {frameIds.length > 1 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={isPlaying ? 'default' : 'outline'}
                      size="icon-sm"
                      aria-label={
                        isPlaying ? 'Pausar slideshow' : 'Reproduzir slideshow'
                      }
                      onClick={() => setIsPlaying((prev) => !prev)}
                    >
                      {isPlaying ? <Pause /> : <Play />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    {isPlaying
                      ? 'Pausar slideshow (Espaço)'
                      : 'Reproduzir slideshow (Espaço)'}
                  </TooltipContent>
                </Tooltip>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Próxima imagem"
                    disabled={safeIndex >= maxIndex}
                    onClick={() => {
                      setIsPlaying(false)
                      setCurrentIndex((prev) => Math.min(maxIndex, prev + 1))
                    }}
                  >
                    <ChevronRight />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Próxima imagem (→)</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Última imagem"
                    disabled={safeIndex >= maxIndex}
                    onClick={() => {
                      setIsPlaying(false)
                      setCurrentIndex(maxIndex)
                    }}
                  >
                    <ChevronsRight />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Última imagem</TooltipContent>
              </Tooltip>
            </div>

            {/* Detections toggle & Zoom controls */}
            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant={showDetections ? 'default' : 'outline'}
                    size="sm"
                    aria-pressed={showDetections}
                    onClick={() => setShowDetections((prev) => !prev)}
                    className="h-7 px-2.5 text-xs"
                  >
                    <Scan data-icon="inline-start" />
                    Detecções
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  {showDetections
                    ? 'Ocultar caixas de detecção'
                    : 'Mostrar caixas de detecção'}
                </TooltipContent>
              </Tooltip>

              <div className="flex items-center gap-0.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Afastar imagem"
                      disabled={zoom <= 1}
                      onClick={() =>
                        setZoom((prev) =>
                          Math.max(1, Number((prev / 1.25).toFixed(2)))
                        )
                      }
                    >
                      <ZoomOut />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">Afastar zoom</TooltipContent>
                </Tooltip>

                <span className="w-11 text-center font-mono text-xs text-muted-foreground tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Aproximar imagem"
                      disabled={zoom >= 4}
                      onClick={() =>
                        setZoom((prev) =>
                          Math.min(4, Number((prev * 1.25).toFixed(2)))
                        )
                      }
                    >
                      <ZoomIn />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">Aproximar zoom</TooltipContent>
                </Tooltip>

                {zoom > 1 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Resetar zoom"
                        onClick={() => setZoom(1)}
                      >
                        <RotateCcw />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">Resetar zoom (0)</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 text-xs tabular-nums">
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex cursor-help items-baseline gap-1.5">
                <span className="text-muted-foreground">ICM</span>
                <span className="font-mono text-sm font-semibold text-foreground">
                  {segment.icm.toFixed(1)}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="top">
              Índice de Condição da Manutenção
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex cursor-help items-baseline gap-1.5">
                <span className="text-muted-foreground">IP</span>
                <span className="font-mono text-sm font-medium text-foreground">
                  {segment.ip.toFixed(1)}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="top">Índice de Pavimento</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex cursor-help items-baseline gap-1.5">
                <span className="text-muted-foreground">IC</span>
                <span className="font-mono text-sm font-medium text-foreground">
                  {segment.ic.toFixed(1)}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="top">Índice de Conservação</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={recalculateMutation.isPending}
                onClick={() =>
                  recalculateMutation.mutate({
                    segmentIndex: segment.segmentIndex,
                  })
                }
              >
                {recalculateMutation.isPending ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <RefreshCw data-icon="inline-start" />
                )}
                {recalculateMutation.isPending
                  ? 'Recalculando...'
                  : 'Recalcular ICM'}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              Executar novamente o cálculo de ICM deste segmento
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" size="sm" asChild>
                <Link
                  to="/viagens/$tripId/anotacoes"
                  params={{ tripId: String(tripId) }}
                  search={{
                    view: 'viewer',
                    ...(activeFrameId ? { frameId: activeFrameId } : {}),
                  }}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <SquareDashedMousePointer data-icon="inline-start" />
                  Anotações do segmento
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              Abrir esta imagem no editor de anotações (nova guia)
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}

export function SegmentImagesDialog({
  tripId,
  segment,
  open,
  onOpenChange,
}: SegmentImagesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        {open && segment && (
          <SegmentImagesViewer
            key={segment.id}
            tripId={tripId}
            segment={segment}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
