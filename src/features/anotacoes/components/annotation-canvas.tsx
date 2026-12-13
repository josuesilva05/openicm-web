import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import { ImageOff } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import {
  type BBoxTuple,
  type FrameDetectionItem,
  getDisciplineMeta,
  parseBbox,
} from '../types'

export type AnnotationTool = 'select' | 'draw' | 'pan'

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

interface DragState {
  mode: 'pan' | 'draw' | 'move' | 'resize'
  pointerId: number
  startClientX: number
  startClientY: number
  startPanX: number
  startPanY: number
  startImgX: number
  startImgY: number
  detectionId?: number
  handle?: HandleId
  initialBbox?: BBoxTuple
}

interface AnnotationCanvasProps {
  imageUrl: string | null
  frameKey: string | number
  detections: FrameDetectionItem[]
  hiddenIds: Set<number>
  showAllBoxes: boolean
  selectedId: number | null
  tool: AnnotationTool
  zoom: number
  fitSignal: number
  onZoomChange: (zoom: number) => void
  onSelect: (id: number | null) => void
  onCreateBbox: (bbox: BBoxTuple) => void
  onBboxCommit: (id: number, bbox: BBoxTuple) => void
}

const HANDLES: HandleId[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function getHandlePos(bbox: BBoxTuple, handle: HandleId): [number, number] {
  const [x1, y1, x2, y2] = bbox
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  switch (handle) {
    case 'nw':
      return [x1, y1]
    case 'n':
      return [mx, y1]
    case 'ne':
      return [x2, y1]
    case 'e':
      return [x2, my]
    case 'se':
      return [x2, y2]
    case 's':
      return [mx, y2]
    case 'sw':
      return [x1, y2]
    case 'w':
      return [x1, my]
  }
}

function getHandleCursor(handle: HandleId): string {
  switch (handle) {
    case 'nw':
    case 'se':
      return 'nwse-resize'
    case 'ne':
    case 'sw':
      return 'nesw-resize'
    case 'n':
    case 's':
      return 'ns-resize'
    case 'e':
    case 'w':
      return 'ew-resize'
  }
}

export function AnnotationCanvas({
  imageUrl,
  frameKey,
  detections,
  hiddenIds,
  showAllBoxes,
  selectedId,
  tool,
  zoom,
  fitSignal,
  onZoomChange,
  onSelect,
  onCreateBbox,
  onBboxCommit,
}: AnnotationCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const dragRef = useRef<DragState | null>(null)

  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null)
  const [imgLoading, setImgLoading] = useState(Boolean(imageUrl))
  const [imgError, setImgError] = useState(false)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [spacePressed, setSpacePressed] = useState(false)
  const [draftBbox, setDraftBbox] = useState<BBoxTuple | null>(null)
  const [previewOverride, setPreviewOverride] = useState<{
    id: number
    bbox: BBoxTuple
  } | null>(null)

  // Reset image loading state when URL changes
  const [lastUrl, setLastUrl] = useState(imageUrl)
  if (lastUrl !== imageUrl) {
    setLastUrl(imageUrl)
    setImgLoading(Boolean(imageUrl))
    setImgError(false)
    setDraftBbox(null)
    setPreviewOverride(null)
  }

  // Spacebar temporary pan & Escape to cancel active draw/move/resize
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const activeDrag = dragRef.current
        if (activeDrag) {
          e.stopPropagation()
          dragRef.current = null
          try {
            viewportRef.current?.releasePointerCapture(activeDrag.pointerId)
          } catch {
            // Ignore if already released
          }
          setDraftBbox(null)
          setPreviewOverride(null)
        }
        return
      }
      if (
        e.code === 'Space' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        setSpacePressed(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false)
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  const fitToViewport = useCallback(
    (naturalW: number, naturalH: number) => {
      const vp = viewportRef.current
      if (!vp || naturalW <= 0 || naturalH <= 0) return
      const rect = vp.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const pad = 28
      const scale = Math.min(
        (rect.width - pad * 2) / naturalW,
        (rect.height - pad * 2) / naturalH,
        1.5
      )
      const nextZoom = Math.max(0.1, Number(scale.toFixed(3)))
      const x = (rect.width - naturalW * nextZoom) / 2
      const y = (rect.height - naturalH * nextZoom) / 2
      onZoomChange(nextZoom)
      setPan({ x, y })
    },
    [onZoomChange]
  )

  useEffect(() => {
    if (imgSize && fitSignal > 0) {
      fitToViewport(imgSize.w, imgSize.h)
    }
  }, [fitSignal, imgSize, fitToViewport])

  const clientToImage = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const img = imgRef.current
      if (!img || !imgSize) return null
      const rect = img.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const x = ((clientX - rect.left) / rect.width) * imgSize.w
      const y = ((clientY - rect.top) / rect.height) * imgSize.h
      return [clamp(x, 0, imgSize.w), clamp(y, 0, imgSize.h)]
    },
    [imgSize]
  )

  const handleWheel = useCallback(
    (e: ReactWheelEvent<HTMLDivElement>) => {
      if (!imgSize) return
      e.preventDefault()
      const vp = viewportRef.current
      if (!vp) return
      const rect = vp.getBoundingClientRect()
      const cursorX = e.clientX - rect.left
      const cursorY = e.clientY - rect.top
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
      const nextZoom = clamp(zoom * factor, 0.1, 8)
      const ratio = nextZoom / zoom
      setPan((prev) => ({
        x: cursorX - (cursorX - prev.x) * ratio,
        y: cursorY - (cursorY - prev.y) * ratio,
      }))
      onZoomChange(nextZoom)
    },
    [imgSize, zoom, onZoomChange]
  )

  const beginPan = useCallback(
    (e: ReactPointerEvent) => {
      dragRef.current = {
        mode: 'pan',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        startImgX: 0,
        startImgY: 0,
      }
      viewportRef.current?.setPointerCapture(e.pointerId)
    },
    [pan.x, pan.y]
  )

  const handleViewportPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!imgSize) return
      // Middle click, pan tool, or Space+drag pans from anywhere
      if (e.button === 1 || tool === 'pan' || spacePressed) {
        e.preventDefault()
        beginPan(e)
        return
      }
      if (e.button !== 0) return

      if (tool === 'draw') {
        const pt = clientToImage(e.clientX, e.clientY)
        if (!pt) return
        e.preventDefault()
        dragRef.current = {
          mode: 'draw',
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
          startImgX: pt[0],
          startImgY: pt[1],
        }
        setDraftBbox([pt[0], pt[1], pt[0], pt[1]])
        viewportRef.current?.setPointerCapture(e.pointerId)
        return
      }

      // Clicking empty canvas deselects
      onSelect(null)
    },
    [imgSize, tool, spacePressed, beginPan, clientToImage, pan.x, pan.y, onSelect]
  )

  const handleBoxPointerDown = useCallback(
    (
      e: ReactPointerEvent,
      detId: number,
      bbox: BBoxTuple
    ) => {
      if (tool === 'pan' || spacePressed || e.button === 1) return
      if (tool === 'draw') return
      e.stopPropagation()
      e.preventDefault()
      onSelect(detId)
      const pt = clientToImage(e.clientX, e.clientY)
      if (!pt) return
      dragRef.current = {
        mode: 'move',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        startImgX: pt[0],
        startImgY: pt[1],
        detectionId: detId,
        initialBbox: bbox,
      }
      viewportRef.current?.setPointerCapture(e.pointerId)
    },
    [tool, spacePressed, onSelect, clientToImage, pan.x, pan.y]
  )

  const handleResizePointerDown = useCallback(
    (
      e: ReactPointerEvent,
      detId: number,
      bbox: BBoxTuple,
      handle: HandleId
    ) => {
      if (tool === 'pan' || spacePressed || e.button === 1) return
      e.stopPropagation()
      e.preventDefault()
      const pt = clientToImage(e.clientX, e.clientY)
      if (!pt) return
      dragRef.current = {
        mode: 'resize',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        startImgX: pt[0],
        startImgY: pt[1],
        detectionId: detId,
        handle,
        initialBbox: bbox,
      }
      viewportRef.current?.setPointerCapture(e.pointerId)
    },
    [tool, spacePressed, clientToImage, pan.x, pan.y]
  )

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return

      if (drag.mode === 'pan') {
        setPan({
          x: drag.startPanX + (e.clientX - drag.startClientX),
          y: drag.startPanY + (e.clientY - drag.startClientY),
        })
        return
      }

      if (!imgSize) return
      const pt = clientToImage(e.clientX, e.clientY)
      if (!pt) return

      if (drag.mode === 'draw') {
        setDraftBbox([
          Math.min(drag.startImgX, pt[0]),
          Math.min(drag.startImgY, pt[1]),
          Math.max(drag.startImgX, pt[0]),
          Math.max(drag.startImgY, pt[1]),
        ])
        return
      }

      if (drag.mode === 'move' && drag.initialBbox && drag.detectionId != null) {
        const [ox1, oy1, ox2, oy2] = drag.initialBbox
        const w = ox2 - ox1
        const h = oy2 - oy1
        const dx = pt[0] - drag.startImgX
        const dy = pt[1] - drag.startImgY
        const nx1 = clamp(ox1 + dx, 0, imgSize.w - w)
        const ny1 = clamp(oy1 + dy, 0, imgSize.h - h)
        setPreviewOverride({
          id: drag.detectionId,
          bbox: [nx1, ny1, nx1 + w, ny1 + h],
        })
        return
      }

      if (
        drag.mode === 'resize' &&
        drag.initialBbox &&
        drag.detectionId != null &&
        drag.handle
      ) {
        let [x1, y1, x2, y2] = drag.initialBbox
        if (drag.handle.includes('w')) x1 = pt[0]
        if (drag.handle.includes('e')) x2 = pt[0]
        if (drag.handle.includes('n')) y1 = pt[1]
        if (drag.handle.includes('s')) y2 = pt[1]
        setPreviewOverride({
          id: drag.detectionId,
          bbox: [
            clamp(Math.min(x1, x2), 0, imgSize.w),
            clamp(Math.min(y1, y2), 0, imgSize.h),
            clamp(Math.max(x1, x2), 0, imgSize.w),
            clamp(Math.max(y1, y2), 0, imgSize.h),
          ],
        })
      }
    },
    [clientToImage, imgSize]
  )

  const handlePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      dragRef.current = null
      try {
        viewportRef.current?.releasePointerCapture(e.pointerId)
      } catch {
        // Ignore if already released
      }

      if (drag.mode === 'draw' && draftBbox) {
        const [x1, y1, x2, y2] = draftBbox
        setDraftBbox(null)
        if (x2 - x1 >= 6 && y2 - y1 >= 6) {
          onCreateBbox(draftBbox)
        }
        return
      }

      if (
        (drag.mode === 'move' || drag.mode === 'resize') &&
        previewOverride &&
        drag.initialBbox
      ) {
        const [ix1, iy1, ix2, iy2] = drag.initialBbox
        const [px1, py1, px2, py2] = previewOverride.bbox
        const changed =
          Math.abs(ix1 - px1) >= 1 ||
          Math.abs(iy1 - py1) >= 1 ||
          Math.abs(ix2 - px2) >= 1 ||
          Math.abs(iy2 - py2) >= 1
        setPreviewOverride(null)
        if (changed && px2 - px1 >= 4 && py2 - py1 >= 4) {
          onBboxCommit(previewOverride.id, previewOverride.bbox)
        }
      }
    },
    [draftBbox, onCreateBbox, previewOverride, onBboxCommit]
  )

  const parsedDetections = useMemo(() => {
    if (!showAllBoxes) return []
    return detections
      .filter((d) => !hiddenIds.has(d.id))
      .map((det) => {
        const bbox =
          previewOverride?.id === det.id
            ? previewOverride.bbox
            : parseBbox(det.bbox)
        return bbox ? { det, bbox } : null
      })
      .filter(
        (item): item is { det: FrameDetectionItem; bbox: BBoxTuple } =>
          item !== null
      )
  }, [detections, hiddenIds, showAllBoxes, previewOverride])

  const strokeScale = 1 / Math.max(0.25, zoom)
  const handleRadius = 5 * strokeScale
  const cursorClass =
    tool === 'pan' || spacePressed
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'draw'
        ? 'cursor-crosshair'
        : 'cursor-default'

  return (
    <div
      ref={viewportRef}
      onWheel={handleWheel}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative h-full w-full flex-1 overflow-hidden select-none bg-neutral-950/90 ${cursorClass}`}
    >
      {!imageUrl ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
          <ImageOff className="size-8 opacity-50" aria-hidden="true" />
          <span>Nenhum frame selecionado.</span>
        </div>
      ) : imgError ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
          <ImageOff className="size-8 opacity-50" aria-hidden="true" />
          <span>Não foi possível carregar a imagem deste frame.</span>
        </div>
      ) : (
        <div
          key={frameKey}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute top-0 left-0 will-change-transform"
        >
          <img
            ref={imgRef}
            src={imageUrl}
            alt={`Frame ${frameKey}`}
            draggable={false}
            onLoad={(e) => {
              const target = e.currentTarget
              const w = target.naturalWidth
              const h = target.naturalHeight
              setImgSize({ w, h })
              setImgLoading(false)
              setImgError(false)
              fitToViewport(w, h)
            }}
            onError={() => {
              setImgLoading(false)
              setImgError(true)
            }}
            className="block max-w-none"
          />

          {imgSize && (
            <svg
              viewBox={`0 0 ${imgSize.w} ${imgSize.h}`}
              width={imgSize.w}
              height={imgSize.h}
              className="absolute inset-0 h-full w-full overflow-visible"
            >
              {parsedDetections.map(({ det, bbox }) => {
                const [x1, y1, x2, y2] = bbox
                const w = x2 - x1
                const h = y2 - y1
                const meta = getDisciplineMeta(det.discipline)
                const isSelected = selectedId === det.id
                const fontSize = clamp(12 * strokeScale, 8, 28)
                const labelText =
                  det.prob != null
                    ? `${det.className || 'sem_classe'} ${Math.round(det.prob * 100)}%`
                    : det.className || 'sem_classe'
                const labelPadX = 5 * strokeScale
                const labelHeight = fontSize + 6 * strokeScale
                const labelY = Math.max(0, y1 - labelHeight)

                return (
                  <g key={det.id}>
                    <rect
                      x={x1}
                      y={y1}
                      width={w}
                      height={h}
                      fill={meta.color}
                      fillOpacity={isSelected ? 0.22 : 0.1}
                      stroke={meta.color}
                      strokeWidth={(isSelected ? 2.5 : 1.75) * strokeScale}
                      onPointerDown={(e) => handleBoxPointerDown(e, det.id, bbox)}
                      style={{
                        cursor:
                          tool === 'select' && !spacePressed
                            ? 'move'
                            : undefined,
                      }}
                    />

                    {/* Label pill */}
                    <g
                      onPointerDown={(e) => handleBoxPointerDown(e, det.id, bbox)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={x1}
                        y={labelY}
                        width={Math.max(
                          48 * strokeScale,
                          labelText.length * fontSize * 0.56 + labelPadX * 2
                        )}
                        height={labelHeight}
                        rx={3 * strokeScale}
                        fill={meta.color}
                        fillOpacity={isSelected ? 0.96 : 0.85}
                      />
                      <text
                        x={x1 + labelPadX}
                        y={labelY + labelHeight - 4 * strokeScale}
                        fill="#ffffff"
                        fontSize={fontSize}
                        fontWeight={600}
                        fontFamily="var(--font-sans)"
                        style={{ pointerEvents: 'none' }}
                      >
                        {labelText}
                      </text>
                    </g>

                    {/* 8 resize handles when selected */}
                    {isSelected && tool === 'select' && !spacePressed && (
                      <>
                        {HANDLES.map((handle) => {
                          const [hx, hy] = getHandlePos(bbox, handle)
                          return (
                            <rect
                              key={handle}
                              x={hx - handleRadius}
                              y={hy - handleRadius}
                              width={handleRadius * 2}
                              height={handleRadius * 2}
                              rx={1.5 * strokeScale}
                              fill="#ffffff"
                              stroke={meta.color}
                              strokeWidth={1.75 * strokeScale}
                              style={{ cursor: getHandleCursor(handle) }}
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, det.id, bbox, handle)
                              }
                            />
                          )
                        })}
                      </>
                    )}
                  </g>
                )
              })}

              {/* Drawing preview rectangle */}
              {draftBbox && (
                <rect
                  x={draftBbox[0]}
                  y={draftBbox[1]}
                  width={Math.max(0, draftBbox[2] - draftBbox[0])}
                  height={Math.max(0, draftBbox[3] - draftBbox[1])}
                  fill="#38bdf8"
                  fillOpacity={0.18}
                  stroke="#38bdf8"
                  strokeWidth={2 * strokeScale}
                  strokeDasharray={`${6 * strokeScale} ${4 * strokeScale}`}
                />
              )}
            </svg>
          )}
        </div>
      )}

      {imgLoading && !imgError && imageUrl && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-950/50">
          <Spinner className="size-6 text-white" />
        </div>
      )}
    </div>
  )
}
