import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  EyeOff,
  Hand,
  Keyboard,
  Maximize2,
  MousePointer2,
  Plus,
  Save,
  Square,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { Spinner } from '@/components/ui/spinner'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useAuth } from '@/features/auth'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  FRAMES_PAGE_SIZE,
  createManualDetection,
  deleteManualDetection,
  fetchFramesPage,
  updateDetection,
} from '../api/annotations.api'
import {
  annotationsKeys,
  useCreateManualDetection,
  useDeleteManualDetection,
  useFrameDetections,
  useFrameImageUrl,
  useFramesPage,
  useFramesSummary,
  useTripCameraSides,
  useUpdateDetection,
} from '../hooks/use-annotations'
import {
  ANNOTATION_DISCIPLINES,
  COMMON_CLASSES_BY_DISCIPLINE,
  DISCIPLINE_META,
  QUALITY_OPTIONS,
  formatBbox,
  getDisciplineMeta,
  getQualityLabel,
  normalizeQualityValue,
  parseBbox,
  type AnnotationDiscipline,
  type BBoxTuple,
  type FrameDetectionItem,
  type UpdateDetectionDto,
} from '../types'
import { AnnotationCanvas, type AnnotationTool } from './annotation-canvas'
import { FramesTableView } from './frames-table-view'

interface AnnotationsWorkspaceProps {
  tripId: number
  viewMode?: 'viewer' | 'table'
  initialFrameId?: number
}

type SidebarTab = 'objects' | 'create'

type UndoEntry =
  | {
      kind: 'create'
      frameId: number
      detectionId: number
      label: string
    }
  | {
      kind: 'update'
      frameId: number
      detectionId: number
      label: string
      previous: UpdateDetectionDto
    }
  | {
      kind: 'delete'
      frameId: number
      label: string
      snapshot: {
        discipline: string
        classId: number
        className: string
        bbox: string
      }
    }

const MAX_UNDO_HISTORY = 30

export function AnnotationsWorkspace({
  tripId,
  viewMode = 'viewer',
  initialFrameId,
}: AnnotationsWorkspaceProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const authorName = user?.displayName || user?.email || 'openicm-web'
  const resolvedInitialFrameRef = useRef<number | null>(null)

  // Filters
  const [selectedCamera, setSelectedCamera] = useState<string | null>(null)
  const [hasDetectionOnly, setHasDetectionOnly] = useState<boolean>(false)
  const [probThreshold, setProbThreshold] = useState<number>(0)
  const [globalIndex, setGlobalIndex] = useState<number>(0)
  const [frameJumpInput, setFrameJumpInput] = useState<string>('1')

  // Canvas state
  const [tool, setTool] = useState<AnnotationTool>('select')
  const [zoom, setZoom] = useState<number>(1)
  const [fitSignal, setFitSignal] = useState<number>(0)
  const [showAllBoxes, setShowAllBoxes] = useState<boolean>(true)
  const [hiddenIds, setHiddenIds] = useState<Set<number>>(() => new Set())
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('objects')

  // Create defaults
  const [createDiscipline, setCreateDiscipline] =
    useState<Exclude<AnnotationDiscipline, 'icm'>>('pavement')
  const [createClassName, setCreateClassName] = useState<string>('panela')

  // Selected object edit buffer
  const [editDiscipline, setEditDiscipline] =
    useState<string>('pavement')
  const [editClassName, setEditClassName] = useState<string>('')
  const [editQuality, setEditQuality] = useState<string>('')

  // Undo history (scoped to current frame)
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([])
  const [isUndoing, setIsUndoing] = useState(false)

  const currentPage = Math.floor(globalIndex / FRAMES_PAGE_SIZE) + 1
  const indexInPage = globalIndex % FRAMES_PAGE_SIZE

  const camerasQuery = useTripCameraSides(tripId)
  const cameraOptions = useMemo(() => {
    const raw = camerasQuery.data ?? []
    return raw.map((c) => c.camera_side).filter(Boolean)
  }, [camerasQuery.data])

  // Prefer "Frente" when available, otherwise pick the first camera returned by the API
  const defaultCamera = useMemo(() => {
    if (cameraOptions.length === 0) return ''
    return (
      cameraOptions.find((side) => side.toLowerCase().includes('frente')) ??
      cameraOptions[0]
    )
  }, [cameraOptions])

  const cameraSide = selectedCamera ?? defaultCamera

  const summaryQuery = useFramesSummary(tripId, cameraSide)
  const framesQuery = useFramesPage({
    tripId,
    page: currentPage,
    limit: FRAMES_PAGE_SIZE,
    cameraSide: cameraSide || undefined,
    hasDetection: hasDetectionOnly ? true : undefined,
    sortBy: 'frameId:ASC',
  })

  const frames = useMemo(
    () => framesQuery.data?.data ?? [],
    [framesQuery.data]
  )
  const totalFrames = framesQuery.data?.meta.totalItems ?? 0
  const currentFrame = frames[indexInPage] ?? frames[0] ?? null
  const currentFrameId = currentFrame?.frameId ?? null

  // Resolve ?frameId= deep link once cameraSide is ready
  useEffect(() => {
    if (!initialFrameId || !cameraSide) return
    if (resolvedInitialFrameRef.current === initialFrameId) return

    let cancelled = false
    const resolve = async () => {
      try {
        const firstPage = await fetchFramesPage({
          tripId,
          page: 1,
          limit: FRAMES_PAGE_SIZE,
          cameraSide,
          sortBy: 'frameId:ASC',
        })
        if (cancelled) return

        const foundFirst = firstPage.data.findIndex(
          (f) => f.frameId === initialFrameId
        )
        if (foundFirst !== -1) {
          resolvedInitialFrameRef.current = initialFrameId
          setGlobalIndex(foundFirst)
          return
        }

        const totalPages = firstPage.meta.totalPages ?? 1
        for (let page = 2; page <= totalPages; page++) {
          const res = await fetchFramesPage({
            tripId,
            page,
            limit: FRAMES_PAGE_SIZE,
            cameraSide,
            sortBy: 'frameId:ASC',
          })
          if (cancelled) return
          const idx = res.data.findIndex((f) => f.frameId === initialFrameId)
          if (idx !== -1) {
            resolvedInitialFrameRef.current = initialFrameId
            setGlobalIndex((page - 1) * FRAMES_PAGE_SIZE + idx)
            return
          }
        }
        resolvedInitialFrameRef.current = initialFrameId
      } catch {
        // Ignore deep-link resolution errors and stay on frame 0
      }
    }

    void resolve()
    return () => {
      cancelled = true
    }
  }, [initialFrameId, cameraSide, tripId])

  const detectionsQuery = useFrameDetections(currentFrameId, probThreshold)
  const detections = useMemo(
    () => detectionsQuery.data ?? [],
    [detectionsQuery.data]
  )

  const createMutation = useCreateManualDetection(currentFrameId)
  const updateMutation = useUpdateDetection(currentFrameId)
  const deleteMutation = useDeleteManualDetection(currentFrameId)

  const selectedDetection = useMemo<FrameDetectionItem | null>(
    () => detections.find((d) => d.id === selectedId) ?? null,
    [detections, selectedId]
  )

  // Store-previous-props render-time sync (avoids cascading setState in effects)
  const currentSelectedId = selectedDetection?.id ?? null
  const [prevSelectedId, setPrevSelectedId] = useState<number | null>(null)
  if (prevSelectedId !== currentSelectedId) {
    setPrevSelectedId(currentSelectedId)
    if (selectedDetection) {
      setEditDiscipline(String(selectedDetection.discipline || 'pavement'))
      setEditClassName(selectedDetection.className || '')
      setEditQuality(normalizeQualityValue(selectedDetection.quality))
    }
  }

  const jumpDisplay = String(totalFrames > 0 ? globalIndex + 1 : 0)
  const [prevJumpDisplay, setPrevJumpDisplay] = useState(jumpDisplay)
  if (prevJumpDisplay !== jumpDisplay) {
    setPrevJumpDisplay(jumpDisplay)
    setFrameJumpInput(jumpDisplay)
  }

  const [prevFrameId, setPrevFrameId] = useState<number | null>(null)
  if (prevFrameId !== currentFrameId) {
    setPrevFrameId(currentFrameId)
    setSelectedId(null)
    setHiddenIds(new Set())
    setUndoStack([])
  }

  const pushUndo = useCallback((entry: UndoEntry) => {
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), entry])
  }, [])

  const {
    imageUrl,
    isLoading: isImageLoading,
  } = useFrameImageUrl(currentFrameId)

  const goToIndex = useCallback(
    (next: number) => {
      if (totalFrames <= 0) return
      const clamped = Math.max(0, Math.min(totalFrames - 1, next))
      setGlobalIndex(clamped)
    },
    [totalFrames]
  )

  const handleCameraChange = (value: string) => {
    setSelectedCamera(value)
    setGlobalIndex(0)
  }

  const handleHasDetectionChange = (checked: boolean) => {
    setHasDetectionOnly(checked)
    setGlobalIndex(0)
  }

  const handleCreateBbox = useCallback(
    (bbox: BBoxTuple) => {
      if (!currentFrameId) return
      const className = createClassName.trim() || 'objeto_manual'
      createMutation.mutate(
        {
          discipline: createDiscipline,
          frame: { id: currentFrameId },
          classId: 0,
          className,
          bbox: formatBbox(bbox),
          user_name_detection: authorName,
        },
        {
          onSuccess: (created) => {
            if (created?.id) {
              pushUndo({
                kind: 'create',
                frameId: currentFrameId,
                detectionId: created.id,
                label: `criar ${className}`,
              })
              setSelectedId(created.id)
              setSidebarTab('objects')
            }
            setTool('select')
          },
        }
      )
    },
    [
      currentFrameId,
      createClassName,
      createDiscipline,
      authorName,
      createMutation,
      pushUndo,
    ]
  )

  const handleBboxCommit = useCallback(
    (id: number, bbox: BBoxTuple) => {
      const target = detections.find((d) => d.id === id)
      const previousBbox = parseBbox(target?.bbox)
      updateMutation.mutate(
        {
          id,
          dto: {
            bbox: formatBbox(bbox),
            edited_by: authorName,
          },
        },
        {
          onSuccess: () => {
            if (currentFrameId && previousBbox) {
              pushUndo({
                kind: 'update',
                frameId: currentFrameId,
                detectionId: id,
                label: `mover ${target?.className || `#${id}`}`,
                previous: { bbox: formatBbox(previousBbox) },
              })
            }
          },
        }
      )
    },
    [detections, currentFrameId, updateMutation, authorName, pushUndo]
  )

  const handleSaveSelected = useCallback(() => {
    if (!selectedDetection || !currentFrameId) return
    const previous: UpdateDetectionDto = {
      discipline: selectedDetection.discipline
        ? String(selectedDetection.discipline)
        : undefined,
      className: selectedDetection.className ?? undefined,
      quality: normalizeQualityValue(selectedDetection.quality) || undefined,
    }
    const label = `editar ${selectedDetection.className || `#${selectedDetection.id}`}`
    updateMutation.mutate(
      {
        id: selectedDetection.id,
        dto: {
          discipline: editDiscipline,
          className: editClassName.trim() || undefined,
          quality: editQuality || undefined,
          edited_by: authorName,
        },
      },
      {
        onSuccess: () => {
          pushUndo({
            kind: 'update',
            frameId: currentFrameId,
            detectionId: selectedDetection.id,
            label,
            previous,
          })
        },
      }
    )
  }, [
    selectedDetection,
    currentFrameId,
    editDiscipline,
    editClassName,
    editQuality,
    authorName,
    updateMutation,
    pushUndo,
  ])

  const handleDeleteSelected = useCallback(() => {
    if (!selectedDetection || !currentFrameId) return
    const parsedBbox = parseBbox(selectedDetection.bbox)
    const snapshot = parsedBbox
      ? {
          discipline: String(selectedDetection.discipline || 'pavement'),
          classId: selectedDetection.classId ?? 0,
          className: selectedDetection.className || 'objeto_manual',
          bbox: formatBbox(parsedBbox),
        }
      : null
    const label = `excluir ${selectedDetection.className || `#${selectedDetection.id}`}`
    deleteMutation.mutate(selectedDetection.id, {
      onSuccess: () => {
        if (snapshot) {
          pushUndo({
            kind: 'delete',
            frameId: currentFrameId,
            label,
            snapshot,
          })
        }
        setSelectedId(null)
      },
    })
  }, [selectedDetection, currentFrameId, deleteMutation, pushUndo])

  const handleUndo = useCallback(async () => {
    if (isUndoing || undoStack.length === 0) return
    const entry = undoStack[undoStack.length - 1]
    setIsUndoing(true)
    try {
      if (entry.kind === 'create') {
        await deleteManualDetection(entry.detectionId)
        setSelectedId((prev) => (prev === entry.detectionId ? null : prev))
      } else if (entry.kind === 'update') {
        await updateDetection(entry.detectionId, {
          ...entry.previous,
          edited_by: authorName,
        })
        setSelectedId(entry.detectionId)
      } else if (entry.kind === 'delete') {
        const recreated = await createManualDetection({
          discipline: entry.snapshot.discipline,
          frame: { id: entry.frameId },
          classId: entry.snapshot.classId,
          className: entry.snapshot.className,
          bbox: entry.snapshot.bbox,
          user_name_detection: authorName,
        })
        if (recreated?.id) {
          setSelectedId(recreated.id)
        }
      }
      setUndoStack((prev) => prev.slice(0, -1))
      await queryClient.invalidateQueries({
        queryKey: [...annotationsKeys.all, 'detections', entry.frameId],
      })
      toast.success(`Desfeito: ${entry.label}`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Não foi possível desfazer a ação.'))
    } finally {
      setIsUndoing(false)
    }
  }, [isUndoing, undoStack, authorName, queryClient])

  const toggleHidden = useCallback((id: number) => {
    setHiddenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const handleOpenFrameFromTable = useCallback(
    (idx: number) => {
      setGlobalIndex(idx)
      navigate({
        to: '/viagens/$tripId/anotacoes',
        params: { tripId: String(tripId) },
        search: { view: 'viewer' },
      })
    },
    [navigate, tripId]
  )

  // CVAT keyboard shortcuts (only active in viewer mode)
  useEffect(() => {
    if (viewMode !== 'viewer') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }
      const key = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'z') {
        e.preventDefault()
        void handleUndo()
        return
      }
      if (key === 'v') {
        setTool('select')
      } else if (key === 'n') {
        setTool('draw')
        setSidebarTab('create')
      } else if (key === 'h') {
        setTool('pan')
      } else if (key === 'o') {
        setShowAllBoxes((prev) => !prev)
      } else if (key === 'f') {
        setFitSignal((s) => s + 1)
      } else if (key === 'a' || e.key === 'ArrowLeft') {
        goToIndex(globalIndex - 1)
      } else if (key === 'd' || e.key === 'ArrowRight') {
        goToIndex(globalIndex + 1)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault()
        handleDeleteSelected()
      } else if (e.key === 'Escape') {
        setSelectedId(null)
        setTool('select')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    viewMode,
    globalIndex,
    goToIndex,
    selectedId,
    handleDeleteSelected,
    handleUndo,
  ])

  const classPresets = COMMON_CLASSES_BY_DISCIPLINE[createDiscipline] ?? []

  return (
    <div className="flex h-full w-full min-h-0 flex-1 flex-col overflow-hidden bg-background">
      {/* ─── Top CVAT Player & Controls Bar ─── */}
      <header className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-1.5">
        {/* Left: back + frame info */}
        <div className="flex min-w-0 items-center gap-2">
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

          <div className="flex min-w-0 items-center gap-2">
            {viewMode === 'viewer' && currentFrame?.cameraSide && (
              <Badge variant="outline">{currentFrame.cameraSide}</Badge>
            )}
            {viewMode === 'viewer' && currentFrame?.frameFileName && (
              <span
                className="hidden max-w-44 truncate font-mono text-xs text-muted-foreground xl:inline"
                title={currentFrame.frameFileName}
              >
                {currentFrame.frameFileName}
              </span>
            )}
            {viewMode === 'table' && (
              <span className="text-xs font-medium text-muted-foreground">
                Lista de frames da viagem
              </span>
            )}
          </div>
        </div>

        {/* Center: frame player (viewer only) */}
        {viewMode === 'viewer' && (
          <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={globalIndex <= 0 || totalFrames === 0}
            aria-label="Primeiro frame"
            onClick={() => goToIndex(0)}
          >
            <ChevronsLeft />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={globalIndex <= 0 || totalFrames === 0}
            aria-label="Frame anterior (A / ←)"
            onClick={() => goToIndex(globalIndex - 1)}
          >
            <ChevronLeft />
          </Button>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              const parsed = Number.parseInt(frameJumpInput, 10)
              if (Number.isFinite(parsed)) {
                goToIndex(parsed - 1)
              }
            }}
            className="flex items-center gap-1.5 px-1"
          >
            <Input
              value={frameJumpInput}
              onChange={(e) => setFrameJumpInput(e.target.value)}
              aria-label="Número do frame"
              className="h-7 w-16 px-2 text-center font-mono text-xs tabular-nums"
            />
            <span className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
              / {totalFrames.toLocaleString('pt-BR')}
            </span>
          </form>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={globalIndex >= totalFrames - 1 || totalFrames === 0}
            aria-label="Próximo frame (D / →)"
            onClick={() => goToIndex(globalIndex + 1)}
          >
            <ChevronRight />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={globalIndex >= totalFrames - 1 || totalFrames === 0}
            aria-label="Último frame"
            onClick={() => goToIndex(totalFrames - 1)}
          >
            <ChevronsRight />
          </Button>
          </div>
        )}

        {/* Right: camera filter, hasDetection, zoom, shortcuts */}
        <div className="flex flex-wrap items-center gap-2">
          {cameraOptions.length > 0 && (
            <Select value={cameraSide} onValueChange={handleCameraChange}>
              <SelectTrigger className="h-7 w-32 text-xs">
                <SelectValue placeholder="Câmera" />
              </SelectTrigger>
              <SelectContent>
                {cameraOptions.map((side) => (
                  <SelectItem key={side} value={side}>
                    {side}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground select-none whitespace-nowrap">
            <Checkbox
              checked={hasDetectionOnly}
              onCheckedChange={(checked) =>
                handleHasDetectionChange(checked === true)
              }
            />
            Com detecção
            {summaryQuery.data && (
              <span className="font-mono tabular-nums">
                ({summaryQuery.data.withDetection.toLocaleString('pt-BR')})
              </span>
            )}
          </label>

          {viewMode === 'viewer' && (
            <>
              <Separator orientation="vertical" className="hidden h-5 md:block" />

              <div className="flex items-center gap-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Afastar"
                  onClick={() => setZoom((z) => Math.max(0.1, z / 1.2))}
                >
                  <ZoomOut />
                </Button>
                <span className="w-11 text-center font-mono text-xs text-muted-foreground tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Aproximar"
                  onClick={() => setZoom((z) => Math.min(8, z * 1.2))}
                >
                  <ZoomIn />
                </Button>
              </div>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Atalhos de teclado"
                  >
                    <Keyboard />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-60 p-3 text-xs">
                  <p className="mb-2 font-semibold text-foreground">Atalhos</p>
                  <div className="flex flex-col gap-1.5 text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Selecionar / mover</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">V</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Desenhar retângulo</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">N</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Mover canvas (Pan)</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">H / Espaço</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Frame anterior / próximo</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">A / D</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Mostrar/ocultar caixas</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">O</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Ajustar à tela</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">F</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Excluir selecionada</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">Del</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Desfazer última ação</span>
                      <kbd className="rounded bg-muted px-1.5 font-mono text-foreground">Ctrl+Z</kbd>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </>
          )}
        </div>
      </header>

      {viewMode === 'table' ? (
        <FramesTableView
          tripId={tripId}
          cameraSide={cameraSide}
          hasDetectionOnly={hasDetectionOnly}
          activeFrameId={currentFrameId}
          onOpenFrame={handleOpenFrameFromTable}
        />
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Vertical Tool Rail */}
        <aside className="flex w-11 shrink-0 flex-col items-center gap-1 border-r bg-card py-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={tool === 'select' ? 'default' : 'ghost'}
                size="icon-sm"
                aria-label="Selecionar (V)"
                onClick={() => setTool('select')}
              >
                <MousePointer2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Selecionar / mover (V)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={tool === 'draw' ? 'default' : 'ghost'}
                size="icon-sm"
                aria-label="Desenhar retângulo (N)"
                onClick={() => {
                  setTool('draw')
                  setSidebarTab('create')
                }}
              >
                <Square />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Desenhar retângulo (N)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={tool === 'pan' ? 'default' : 'ghost'}
                size="icon-sm"
                aria-label="Mover canvas (H)"
                onClick={() => setTool('pan')}
              >
                <Hand />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Mover canvas (H)</TooltipContent>
          </Tooltip>

          <Separator className="my-1 w-6" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={showAllBoxes ? 'ghost' : 'secondary'}
                size="icon-sm"
                aria-label="Alternar visibilidade das caixas (O)"
                onClick={() => setShowAllBoxes((prev) => !prev)}
              >
                {showAllBoxes ? <Eye /> : <EyeOff />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {showAllBoxes ? 'Ocultar caixas (O)' : 'Mostrar caixas (O)'}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Ajustar à tela (F)"
                onClick={() => setFitSignal((s) => s + 1)}
              >
                <Maximize2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Ajustar à tela (F)</TooltipContent>
          </Tooltip>

          <Separator className="my-1 w-6" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={undoStack.length === 0 || isUndoing}
                aria-label="Desfazer última ação (Ctrl+Z)"
                onClick={() => void handleUndo()}
              >
                <Undo2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {undoStack.length > 0
                ? `Desfazer: ${undoStack[undoStack.length - 1].label} (Ctrl+Z)`
                : 'Desfazer (Ctrl+Z)'}
            </TooltipContent>
          </Tooltip>

          {selectedDetection && (
            <>
              <Separator className="my-1 w-6" />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={deleteMutation.isPending}
                    aria-label="Excluir anotação selecionada (Del)"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  Excluir anotação (Del)
                </TooltipContent>
              </Tooltip>
            </>
          )}
        </aside>

        {/* Center Canvas */}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {(framesQuery.isLoading && !currentFrame) ||
          (isImageLoading && currentFrameId) ? (
            <div className="flex flex-1 items-center justify-center bg-neutral-950/90">
              <Spinner className="size-6 text-white" />
            </div>
          ) : (
            <AnnotationCanvas
              imageUrl={imageUrl}
              frameKey={currentFrameId ?? 'empty'}
              detections={detections}
              hiddenIds={hiddenIds}
              showAllBoxes={showAllBoxes}
              selectedId={selectedId}
              tool={tool}
              zoom={zoom}
              fitSignal={fitSignal}
              onZoomChange={setZoom}
              onSelect={setSelectedId}
              onCreateBbox={handleCreateBbox}
              onBboxCommit={handleBboxCommit}
            />
          )}

          {/* Subtle bottom status bar */}
          <div className="flex h-7 shrink-0 items-center justify-between border-t bg-card px-3 text-xs text-muted-foreground tabular-nums">
            <div className="flex items-center gap-3 truncate">
              <span>
                Modo:{' '}
                <strong className="font-medium text-foreground">
                  {tool === 'draw'
                    ? 'Desenhar'
                    : tool === 'pan'
                      ? 'Mover canvas'
                      : 'Selecionar'}
                </strong>
              </span>
              {currentFrame && (
                <span className="hidden truncate font-mono sm:inline">
                  {currentFrame.lat?.toFixed(5)}, {currentFrame.lon?.toFixed(5)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span>
                {detections.length}{' '}
                {detections.length === 1 ? 'detecção' : 'detecções'}
              </span>
              {probThreshold > 0 && <span>Conf. ≥ {probThreshold}%</span>}
            </div>
          </div>
        </main>

        {/* Right CVAT Objects / Labels Sidebar */}
        <aside className="flex w-72 shrink-0 flex-col border-l bg-card lg:w-80">
          {/* Segmented sidebar tabs */}
          <div className="shrink-0 border-b p-2">
            <div
              role="group"
              aria-label="Painel lateral"
              className="grid h-8 w-full grid-cols-2 divide-x divide-border overflow-hidden rounded-lg border border-border"
            >
              <button
                type="button"
                aria-pressed={sidebarTab === 'objects'}
                onClick={() => setSidebarTab('objects')}
                className={cn(
                  'inline-flex h-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium transition-colors',
                  sidebarTab === 'objects'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
              >
                Objetos ({detections.length})
              </button>
              <button
                type="button"
                aria-pressed={sidebarTab === 'create'}
                onClick={() => setSidebarTab('create')}
                className={cn(
                  'inline-flex h-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium transition-colors',
                  sidebarTab === 'create'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Criar
              </button>
            </div>
          </div>

          {sidebarTab === 'objects' ? (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Confidence threshold quick filter */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2 text-xs">
                <span className="text-muted-foreground">Confiança mín.</span>
                <div className="flex items-center gap-1">
                  {[0, 50, 75, 90].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setProbThreshold(val)}
                      className={cn(
                        'cursor-pointer rounded px-1.5 py-0.5 font-mono text-xs transition-colors',
                        probThreshold === val
                          ? 'bg-muted font-semibold text-foreground'
                          : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                      )}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable object list */}
              <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
                {detectionsQuery.isLoading ? (
                  <div className="flex flex-1 items-center justify-center py-10">
                    <Spinner className="size-5 text-muted-foreground" />
                  </div>
                ) : detections.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-1 px-4 py-10 text-center text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      Sem detecções neste frame
                    </p>
                    <p>
                      Use a ferramenta <strong>Retângulo (N)</strong> para criar
                      uma anotação manual.
                    </p>
                  </div>
                ) : (
                  detections.map((det) => {
                    const meta = getDisciplineMeta(det.discipline)
                    const qual = getQualityLabel(det.quality)
                    const isSelected = selectedId === det.id
                    const isHidden = hiddenIds.has(det.id)
                    return (
                      <div
                        key={det.id}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors',
                          isSelected
                            ? 'border-primary/40 bg-muted/80'
                            : 'border-transparent hover:bg-muted/40'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(det.id)}
                          className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-left"
                        >
                          <span
                            className="mt-1 size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span
                              className={cn(
                                'truncate font-medium',
                                isHidden
                                  ? 'text-muted-foreground line-through'
                                  : 'text-foreground'
                              )}
                              title={det.className || 'sem_classe'}
                            >
                              {det.className || 'sem_classe'}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                              <span>{meta.short}</span>
                              {det.prob != null && (
                                <span className="font-mono tabular-nums">
                                  {Math.round(det.prob * 100)}%
                                </span>
                              )}
                              {det.quality && (
                                <span
                                  className="font-medium"
                                  style={{ color: qual.color }}
                                >
                                  {qual.label}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={
                            isHidden ? 'Mostrar objeto' : 'Ocultar objeto'
                          }
                          onClick={() => toggleHidden(det.id)}
                        >
                          {isHidden ? <EyeOff /> : <Eye />}
                        </Button>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Inline editor for selected detection */}
              {selectedDetection && (
                <div className="flex shrink-0 flex-col gap-2.5 border-t bg-muted/20 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">
                      Editar #{selectedDetection.id}
                    </span>
                    {parseBbox(selectedDetection.bbox) && (
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {formatBbox(parseBbox(selectedDetection.bbox)!)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor="edit-disc" className="text-xs">
                      Disciplina
                    </Label>
                    <Select
                      value={editDiscipline}
                      onValueChange={setEditDiscipline}
                    >
                      <SelectTrigger id="edit-disc" className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ANNOTATION_DISCIPLINES.map((disc) => (
                          <SelectItem key={disc} value={disc}>
                            {DISCIPLINE_META[disc].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor="edit-class" className="text-xs">
                      Classe
                    </Label>
                    <Input
                      id="edit-class"
                      value={editClassName}
                      onChange={(e) => setEditClassName(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor="edit-qual" className="text-xs">
                      Qualidade
                    </Label>
                    <Select value={editQuality} onValueChange={setEditQuality}>
                      <SelectTrigger id="edit-qual" className="h-8 text-xs">
                        <SelectValue placeholder="Sem avaliação" />
                      </SelectTrigger>
                      <SelectContent>
                        {QUALITY_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1"
                      disabled={updateMutation.isPending}
                      onClick={handleSaveSelected}
                    >
                      <Save data-icon="inline-start" />
                      Salvar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      disabled={deleteMutation.isPending}
                      aria-label="Excluir anotação"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={handleDeleteSelected}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
              <p className="text-xs text-muted-foreground">
                Escolha a disciplina e a classe padrão. Depois clique em{' '}
                <strong>Desenhar (N)</strong> e arraste sobre a imagem para
                criar uma anotação manual.
              </p>

              <div className="flex flex-col gap-1">
                <Label htmlFor="create-disc" className="text-xs">
                  Disciplina
                </Label>
                <Select
                  value={createDiscipline}
                  onValueChange={(v) => {
                    const nextDisc = v as Exclude<AnnotationDiscipline, 'icm'>
                    setCreateDiscipline(nextDisc)
                    const first = COMMON_CLASSES_BY_DISCIPLINE[nextDisc]?.[0]
                    if (first) setCreateClassName(first)
                  }}
                >
                  <SelectTrigger id="create-disc" className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ANNOTATION_DISCIPLINES.map((disc) => (
                      <SelectItem key={disc} value={disc}>
                        {DISCIPLINE_META[disc].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="create-class" className="text-xs">
                  Nome da classe
                </Label>
                <Input
                  id="create-class"
                  value={createClassName}
                  onChange={(e) => setCreateClassName(e.target.value)}
                  placeholder="Ex.: panela"
                  className="h-8 text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Atalhos de classe
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {classPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCreateClassName(preset)}
                      className={cn(
                        'cursor-pointer rounded-md border px-2 py-1 text-xs font-medium transition-colors',
                        createClassName === preset
                          ? 'border-primary/40 bg-muted text-foreground'
                          : 'border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="button"
                className="mt-2 w-full"
                onClick={() => setTool('draw')}
                disabled={!currentFrameId}
              >
                <Square data-icon="inline-start" />
                {tool === 'draw' ? 'Desenhando no canvas...' : 'Ativar desenho (N)'}
              </Button>
            </div>
          )}
        </aside>
        </div>
      )}
    </div>
  )
}
