'use no memo'

import { useMemo, useState } from 'react'
import {
  useTable,
  type ColumnDef,
  type PaginationState,
} from '@tanstack/react-table'
import {
  AlertCircle,
  Camera,
  Eye,
  MoreHorizontal,
  RefreshCw,
  Search,
  Settings2,
} from 'lucide-react'
import { Badge } from '@/components/reui/badge'
import {
  DataGrid,
  dataGridFeatures,
  type DataGridFeatures,
} from '@/components/reui/data-grid/data-grid'
import { DataGridColumnHeader } from '@/components/reui/data-grid/data-grid-column-header'
import { DataGridColumnVisibility } from '@/components/reui/data-grid/data-grid-column-visibility'
import type { DataGridI18nOverrides } from '@/components/reui/data-grid/data-grid-i18n'
import { DataGridPagination } from '@/components/reui/data-grid/data-grid-pagination'
import { DataGridScrollArea } from '@/components/reui/data-grid/data-grid-scroll-area'
import { DataGridTable } from '@/components/reui/data-grid/data-grid-table'
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from '@/components/reui/frame'
import { IconTile } from '@/components/reui/icon-tile'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useFramesPage } from '../hooks/use-annotations'
import type { VFrameGoproQgis } from '../types'

interface FramesTableViewProps {
  tripId: number
  cameraSide: string
  hasDetectionOnly: boolean
  activeFrameId: number | null
  onOpenFrame: (globalIndex: number) => void
}

interface IndexedFrame extends VFrameGoproQgis {
  globalIndex: number
  frameNumber: number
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

const DATA_GRID_I18N_PT: DataGridI18nOverrides = {
  labels: {
    sortAscending: 'Crescente',
    sortDescending: 'Decrescente',
    pinColumnStart: 'Fixar à esquerda',
    pinColumnEnd: 'Fixar à direita',
    moveColumnStart: 'Mover para esquerda',
    moveColumnEnd: 'Mover para direita',
    columnsMenu: 'Colunas',
    unpinColumn: (title) => `Desafixar ${title}`,
    toggleColumns: 'Colunas visíveis',
    loading: 'Carregando frames...',
    empty: 'Nenhum frame encontrado.',
    rowsPerPage: 'Linhas por página',
    paginationInfo: ({ from, to, count }) => `${from} - ${to} de ${count}`,
    previousPage: 'Página anterior',
    nextPage: 'Próxima página',
    goToPage: (page) => `Ir para página ${page}`,
  },
}

export function FramesTableView({
  tripId,
  cameraSide,
  hasDetectionOnly,
  activeFrameId,
  onOpenFrame,
}: FramesTableViewProps) {
  const [search, setSearch] = useState('')
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 15,
  })

  // Reset to page 1 when parent filters change
  const filterKey = `${cameraSide}-${hasDetectionOnly}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey)
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }

  const { data, isLoading, isFetching, isError, error, refetch } = useFramesPage(
    {
      tripId,
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      cameraSide: cameraSide || undefined,
      hasDetection: hasDetectionOnly ? true : undefined,
      sortBy: 'frameId:ASC',
    }
  )

  const frames = useMemo(() => data?.data ?? [], [data])
  const totalItems = data?.meta.totalItems ?? 0
  const totalPages = data?.meta.totalPages ?? 1
  const currentPage = data?.meta.currentPage ?? pagination.pageIndex + 1

  const indexedFrames = useMemo<IndexedFrame[]>(() => {
    const baseIndex = pagination.pageIndex * pagination.pageSize
    return frames.map((item, idx) => ({
      ...item,
      globalIndex: baseIndex + idx,
      frameNumber: baseIndex + idx + 1,
    }))
  }, [frames, pagination.pageIndex, pagination.pageSize])

  const filteredFrames = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '')
    if (!q) return indexedFrames
    return indexedFrames.filter(
      (item) =>
        String(item.frameNumber).includes(q) ||
        String(item.frameId).includes(q) ||
        (item.frameFileName ?? '').toLowerCase().includes(q) ||
        (item.videoName ?? '').toLowerCase().includes(q) ||
        (item.cameraSide ?? '').toLowerCase().includes(q)
    )
  }, [indexedFrames, search])

  const columns = useMemo<ColumnDef<DataGridFeatures, IndexedFrame>[]>(
    () => [
      {
        id: 'frameNumber',
        accessorKey: 'frameNumber',
        size: 112,
        enableHiding: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="Frame" column={column} />
        ),
        cell: ({ row }) => {
          const isCurrent = row.original.frameId === activeFrameId
          return (
            <div className="flex items-center gap-2">
              <IconTile variant="elevated" size="xs" aria-hidden="true">
                <Camera />
              </IconTile>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onOpenFrame(row.original.globalIndex)}
                    className={cn(
                      'cursor-pointer font-mono text-xs font-medium underline-offset-2 transition-colors hover:text-primary hover:underline tabular-nums',
                      isCurrent ? 'text-primary' : 'text-foreground'
                    )}
                  >
                    #{row.original.frameNumber}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  ID do frame: {row.original.frameId}
                </TooltipContent>
              </Tooltip>
            </div>
          )
        },
        footer: () => (
          <span className="inline-flex items-center gap-1.5">
            <span className="text-foreground">Total</span>
            <span
              aria-hidden="true"
              className="size-1 shrink-0 rounded-full bg-muted-foreground/40"
            />
            <span className="tabular-nums">
              {totalItems.toLocaleString('pt-BR')}{' '}
              {totalItems === 1 ? 'frame' : 'frames'}
            </span>
          </span>
        ),
        meta: {
          headerTitle: 'Frame',
          skeleton: (
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-12" />
            </div>
          ),
        },
      },
      {
        id: 'frameFileName',
        accessorKey: 'frameFileName',
        size: 220,
        header: ({ column }) => (
          <DataGridColumnHeader title="Arquivo" column={column} />
        ),
        cell: ({ row }) => (
          <span
            className="block truncate font-medium text-foreground"
            title={row.original.frameFileName}
          >
            {row.original.frameFileName || '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Arquivo',
          skeleton: <Skeleton className="h-4 w-36" />,
        },
      },
      {
        id: 'videoName',
        accessorKey: 'videoName',
        size: 210,
        header: ({ column }) => (
          <DataGridColumnHeader title="Vídeo" column={column} />
        ),
        cell: ({ row }) => (
          <span
            className="block truncate text-muted-foreground"
            title={row.original.videoName}
          >
            {row.original.videoName || '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Vídeo',
          skeleton: <Skeleton className="h-4 w-36" />,
        },
      },
      {
        id: 'cameraSide',
        accessorKey: 'cameraSide',
        size: 132,
        header: ({ column }) => (
          <DataGridColumnHeader title="Câmera" column={column} />
        ),
        cell: ({ row }) =>
          row.original.cameraSide ? (
            <Badge variant="secondary" className="max-w-full truncate">
              {row.original.cameraSide}
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
        meta: {
          headerTitle: 'Câmera',
          skeleton: <Skeleton className="h-5 w-16" />,
        },
      },
      {
        id: 'totalDetection',
        accessorKey: 'totalDetection',
        size: 120,
        header: ({ column }) => (
          <DataGridColumnHeader title="Detecções" column={column} />
        ),
        cell: ({ row }) => {
          const count = row.original.totalDetection ?? 0
          return count > 0 ? (
            <Badge variant="info-light" className="tabular-nums">
              {count}
            </Badge>
          ) : (
            <span className="text-muted-foreground tabular-nums">0</span>
          )
        },
        meta: {
          headerTitle: 'Detecções',
          skeleton: <Skeleton className="h-5 w-10" />,
        },
      },
      {
        id: 'timestampReal',
        accessorKey: 'timestampReal',
        size: 164,
        header: ({ column }) => (
          <DataGridColumnHeader title="Data / Hora" column={column} />
        ),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help whitespace-nowrap font-medium text-foreground tabular-nums">
                {formatDateTime(row.original.timestampReal)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">
              {row.original.timestampReal}
            </TooltipContent>
          </Tooltip>
        ),
        meta: {
          headerTitle: 'Data / Hora',
          headerClassName:
            'bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          cellClassName:
            'bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          skeleton: <Skeleton className="h-4 w-28" />,
        },
      },
      {
        id: 'fps',
        accessorKey: 'fps',
        size: 72,
        header: ({ column }) => (
          <DataGridColumnHeader title="FPS" column={column} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {row.original.fps ?? '—'}
          </span>
        ),
        meta: {
          headerTitle: 'FPS',
          skeleton: <Skeleton className="h-4 w-8" />,
        },
      },
      {
        id: 'lat',
        accessorKey: 'lat',
        size: 112,
        header: ({ column }) => (
          <DataGridColumnHeader title="Latitude" column={column} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {typeof row.original.lat === 'number'
              ? row.original.lat.toFixed(5)
              : '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Latitude',
          skeleton: <Skeleton className="h-4 w-20" />,
        },
      },
      {
        id: 'lon',
        accessorKey: 'lon',
        size: 112,
        header: ({ column }) => (
          <DataGridColumnHeader title="Longitude" column={column} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {typeof row.original.lon === 'number'
              ? row.original.lon.toFixed(5)
              : '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Longitude',
          skeleton: <Skeleton className="h-4 w-20" />,
        },
      },
      {
        id: 'actions',
        size: 48,
        enableHiding: false,
        enableSorting: false,
        header: () => null,
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Ações para frame #${row.original.frameNumber}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => onOpenFrame(row.original.globalIndex)}
              >
                <Eye />
                Abrir no visualizador
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
        meta: {
          headerClassName: 'text-end',
          cellClassName: 'text-end',
          skeleton: <Skeleton className="ms-auto size-6" />,
        },
      },
    ],
    [activeFrameId, onOpenFrame, totalItems]
  )

  const table = useTable({
    features: dataGridFeatures,
    data: filteredFrames,
    columns,
    getRowId: (row) => String(row.frameId),
    manualPagination: true,
    rowCount: totalItems,
    state: { pagination },
    initialState: {
      columnPinning: {
        start: ['frameNumber'],
        end: ['actions'],
      },
    },
    onPaginationChange: setPagination,
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
      <Frame dense className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        <FrameHeader className="flex-row items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-px">
            <FrameTitle className="text-base">Frames</FrameTitle>
            <FrameDescription className="text-xs">
              Navegue pelos frames capturados e abra no visualizador CVAT
            </FrameDescription>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                data-icon="inline-start"
                className={cn(isFetching && 'animate-spin')}
              />
              <span className="max-sm:sr-only">Atualizar</span>
            </Button>
          </div>
        </FrameHeader>

        <FramePanel className="flex min-h-0 flex-1 flex-col overflow-hidden p-0">
          {isError && (
            <div className="p-4">
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                  <span>
                    {getApiErrorMessage(
                      error,
                      'Não foi possível carregar os frames da viagem.'
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => refetch()}
                  >
                    Tentar novamente
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          )}

          <DataGrid
            table={table}
            recordCount={search.trim() ? filteredFrames.length : totalItems}
            isLoading={isLoading}
            i18n={DATA_GRID_I18N_PT}
            emptyMessage={
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Nenhum frame encontrado
                </p>
                <p className="text-xs text-muted-foreground">
                  Ajuste a busca ou os filtros de câmera para ver os registros.
                </p>
                {search.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSearch('')}
                  >
                    Limpar busca
                  </Button>
                )}
              </div>
            }
            tableLayout={{
              dense: false,
              headerSticky: true,
              headerBackground: false,
              rowBorder: true,
              width: 'fixed',
              columnsPinnable: true,
              columnsVisibility: true,
            }}
            tableClassNames={{
              base: 'min-w-[1040px]',
              bodyRow: 'group/row [&>td]:py-2.5',
              footer: '[&>tr:first-child>td]:border-t',
            }}
          >
            {/* Toolbar */}
            <div className="flex shrink-0 items-center gap-2 px-(--frame-panel-header-px) py-(--frame-panel-header-py)">
              <InputGroup className="min-w-0 flex-1 sm:max-w-72">
                <InputGroupAddon align="inline-start">
                  <Search aria-hidden="true" />
                </InputGroupAddon>
                <InputGroupInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar frame, arquivo ou vídeo..."
                  aria-label="Buscar frames"
                />
              </InputGroup>

              <div className="ms-auto flex shrink-0 items-center gap-2">
                <DataGridColumnVisibility
                  table={table}
                  trigger={
                    <Button type="button" variant="outline" size="sm">
                      <Settings2 data-icon="inline-start" />
                      <span className="max-sm:sr-only">Colunas</span>
                    </Button>
                  }
                />
              </div>
            </div>

            <Separator />

            {/* Scrollable table body inside fixed-height viewport */}
            <div className="min-h-0 flex-1 overflow-hidden [&>div]:h-full">
              <DataGridScrollArea className="h-full">
                <DataGridTable />
              </DataGridScrollArea>
            </div>

            <Separator />

            <FrameFooter className="shrink-0">
              <DataGridPagination
                sizes={[10, 15, 25, 50, 100]}
                info={`${totalItems.toLocaleString('pt-BR')} ${totalItems === 1 ? 'frame' : 'frames'} · Página ${currentPage} de ${totalPages}`}
              />
            </FrameFooter>
          </DataGrid>
        </FramePanel>
      </Frame>
    </div>
  )
}
