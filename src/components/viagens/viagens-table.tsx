'use no memo'

import { useMemo, useState } from 'react'
import {
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table'
import {
  Camera,
  Download,
  Eye,
  Info,
  ListFilter,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/reui/badge'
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
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import {
  VIAGENS_DATA,
  type ViagemRecord,
  type ViagemStatus,
} from './viagens-data'

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`
}

const STATUS_META: Record<
  ViagemStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  concluida: {
    label: 'Concluída',
    variant: 'success-light',
  },
  processando: {
    label: 'Processando',
    variant: 'warning-light',
  },
  pendente: {
    label: 'Pendente',
    variant: 'secondary',
  },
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
    loading: 'Carregando viagens...',
    empty: 'Nenhuma viagem encontrada.',
    rowsPerPage: 'Linhas por página',
    paginationInfo: ({ from, to, count }) => `${from} - ${to} de ${count}`,
    previousPage: 'Página anterior',
    nextPage: 'Próxima página',
    goToPage: (page) => `Ir para página ${page}`,
  },
}

export function ViagensTable() {
  const [search, setSearch] = useState('')
  const [selectedStatuses, setSelectedStatuses] = useState<ViagemStatus[]>([])
  const [sorting, setSorting] = useState<SortingState>([])
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [isLoading] = useState(false)

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    return VIAGENS_DATA.filter((item) => {
      if (
        selectedStatuses.length > 0 &&
        !selectedStatuses.includes(item.status)
      ) {
        return false
      }
      if (!q) return true
      return (
        item.trecho.toLowerCase().includes(q) ||
        item.rodovia.toLowerCase().includes(q) ||
        item.operador.toLowerCase().includes(q)
      )
    })
  }, [search, selectedStatuses])

  const completedPct = useMemo(() => {
    if (VIAGENS_DATA.length === 0) return '0.0'
    const sum = VIAGENS_DATA.reduce((acc, v) => acc + v.progressoIa, 0)
    return (sum / VIAGENS_DATA.length).toFixed(1)
  }, [])

  const totalDuracaoMin = useMemo(
    () => filteredData.reduce((acc, v) => acc + v.duracaoMin, 0),
    [filteredData]
  )

  const totalExtensao = useMemo(
    () => filteredData.reduce((acc, v) => acc + v.extensaoKm, 0),
    [filteredData]
  )

  const columns = useMemo<ColumnDef<DataGridFeatures, ViagemRecord>[]>(
    () => [
      {
        id: 'trecho',
        accessorKey: 'trecho',
        size: 236,
        enableHiding: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="Trecho" column={column} />
        ),
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2">
            <IconTile variant="elevated" size="xs" aria-hidden="true">
              <Camera />
            </IconTile>
            <button
              type="button"
              className="cursor-pointer truncate text-left font-medium text-foreground underline-offset-2 transition-colors hover:text-primary hover:underline"
            >
              {row.original.trecho}
            </button>
          </div>
        ),
        footer: () => (
          <span className="inline-flex items-center gap-1.5">
            <span className="text-foreground">Total</span>
            <span
              aria-hidden="true"
              className="size-1 shrink-0 rounded-full bg-muted-foreground/40"
            />
            <span className="tabular-nums">
              {filteredData.length}{' '}
              {filteredData.length === 1 ? 'viagem' : 'viagens'}
            </span>
          </span>
        ),
        meta: {
          headerTitle: 'Trecho',
          skeleton: (
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-32" />
            </div>
          ),
        },
      },
      {
        id: 'rodovia',
        accessorKey: 'rodovia',
        size: 96,
        header: ({ column }) => (
          <DataGridColumnHeader title="Rodovia" column={column} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.rodovia}
          </span>
        ),
        meta: {
          headerTitle: 'Rodovia',
          headerClassName: 'text-end [&>div]:justify-end',
          cellClassName: 'text-end tabular-nums',
          skeleton: <Skeleton className="ms-auto h-4 w-14" />,
        },
      },
      {
        id: 'extensaoKm',
        accessorKey: 'extensaoKm',
        size: 104,
        header: ({ column }) => (
          <DataGridColumnHeader title="Extensão" column={column} />
        ),
        cell: ({ row }) => `${row.original.extensaoKm.toFixed(1)} km`,
        footer: () => (
          <span className="font-medium text-foreground tabular-nums">
            {totalExtensao.toFixed(1)} km
          </span>
        ),
        meta: {
          headerTitle: 'Extensão',
          headerClassName: 'text-end [&>div]:justify-end',
          cellClassName: 'text-end tabular-nums',
          skeleton: <Skeleton className="ms-auto h-4 w-16" />,
        },
      },
      {
        id: 'arquivos',
        accessorKey: 'arquivos',
        size: 104,
        header: ({ column }) => (
          <DataGridColumnHeader title="Frames" column={column} />
        ),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="cursor-help font-medium text-foreground underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 hover:decoration-foreground"
              >
                {row.original.arquivos.toLocaleString('pt-BR')}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {row.original.camera} · {row.original.operador}
            </TooltipContent>
          </Tooltip>
        ),
        meta: {
          headerTitle: 'Frames',
          headerClassName: 'text-end [&>div]:justify-end',
          cellClassName: 'text-end tabular-nums',
          skeleton: <Skeleton className="ms-auto h-4 w-14" />,
        },
      },
      {
        id: 'ocorrencias',
        accessorKey: 'ocorrencias',
        size: 112,
        header: ({ column }) => (
          <DataGridColumnHeader title="Ocorrências" column={column} />
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`${row.original.ocorrencias} ocorrências detectadas`}
                  className="cursor-help text-muted-foreground opacity-0 transition-opacity group-hover/row:opacity-100 hover:text-foreground focus-visible:opacity-100"
                >
                  <Info className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">
                Placas, drenagem e anomalias detectadas
              </TooltipContent>
            </Tooltip>
            <span>{row.original.ocorrencias}</span>
          </div>
        ),
        meta: {
          headerTitle: 'Ocorrências',
          headerClassName: 'text-end [&>div]:justify-end',
          cellClassName: 'text-end tabular-nums',
          skeleton: <Skeleton className="ms-auto h-4 w-10" />,
        },
      },
      {
        id: 'progressoIa',
        accessorKey: 'progressoIa',
        size: 124,
        header: ({ column }) => (
          <DataGridColumnHeader title="Progresso IA" column={column} />
        ),
        cell: ({ row }) => {
          const pct = row.original.progressoIa
          const isLow = pct < 60
          return (
            <div className="flex w-full items-center justify-end gap-2">
              <Progress
                value={pct}
                className={cn(
                  'w-12 flex-none',
                  isLow && '[&_[data-slot=progress-indicator]]:bg-warning'
                )}
              />
              <span
                className={cn(
                  'w-10 text-right text-xs',
                  isLow ? 'text-warning-foreground' : 'text-muted-foreground'
                )}
              >
                {pct}%
              </span>
            </div>
          )
        },
        meta: {
          headerTitle: 'Progresso IA',
          headerClassName: 'text-end [&>div]:justify-end',
          cellClassName: 'text-end tabular-nums',
          skeleton: <Skeleton className="ms-auto h-4 w-20" />,
        },
      },
      {
        id: 'duracaoMin',
        accessorKey: 'duracaoMin',
        size: 108,
        header: ({ column }) => (
          <DataGridColumnHeader title="Duração" column={column} />
        ),
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {formatDuration(row.original.duracaoMin)}
          </span>
        ),
        footer: () => (
          <span className="font-medium text-foreground tabular-nums">
            {formatDuration(totalDuracaoMin)}
          </span>
        ),
        meta: {
          headerTitle: 'Duração',
          headerClassName:
            'text-end [&>div]:justify-end bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          cellClassName:
            'text-end tabular-nums bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          skeleton: <Skeleton className="ms-auto h-4 w-16" />,
        },
      },
      {
        id: 'data',
        accessorKey: 'data',
        size: 112,
        header: ({ column }) => (
          <DataGridColumnHeader title="Data" column={column} />
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums">
            {row.original.data}
          </span>
        ),
        meta: {
          headerTitle: 'Data',
          skeleton: <Skeleton className="h-4 w-20" />,
        },
      },
      {
        id: 'status',
        accessorKey: 'status',
        size: 108,
        header: ({ column }) => (
          <DataGridColumnHeader title="Status" column={column} />
        ),
        cell: ({ row }) => {
          const meta = STATUS_META[row.original.status]
          return <Badge variant={meta.variant}>{meta.label}</Badge>
        },
        meta: {
          headerTitle: 'Status',
          skeleton: <Skeleton className="h-5 w-20" />,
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
                aria-label={`Ações para ${row.original.trecho}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem>
                <Eye />
                Abrir viagem
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Download />
                Baixar vídeos
              </DropdownMenuItem>
              <DropdownMenuItem>
                <RefreshCw />
                Reprocessar IA
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2 />
                Excluir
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
    [filteredData.length, totalDuracaoMin, totalExtensao]
  )

  const table = useTable({
    features: dataGridFeatures,
    data: filteredData,
    columns,
    getRowId: (row) => row.id,
    state: {
      sorting,
      pagination,
    },
    initialState: {
      columnPinning: {
        start: ['trecho'],
        end: ['actions'],
      },
    },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  })

  function toggleStatus(status: ViagemStatus) {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setSelectedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((item) => item !== status)
        : [...prev, status]
    )
  }

  return (
    <Frame dense className="w-full">
      <FrameHeader className="flex-row items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-px">
          <FrameTitle>Viagens</FrameTitle>
          <FrameDescription className="text-xs">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span>{VIAGENS_DATA.length} viagens</span>
              <span
                aria-hidden="true"
                className="size-1 shrink-0 rounded-full bg-muted-foreground/40"
              />
              <span className="tabular-nums">{completedPct}% processadas</span>
            </span>
          </FrameDescription>
        </div>

        <Button type="button" size="sm" className="shrink-0">
          <Plus aria-hidden="true" />
          Nova viagem
        </Button>
      </FrameHeader>

      <FramePanel className="p-0">
        <DataGrid
          table={table}
          recordCount={filteredData.length}
          isLoading={isLoading}
          i18n={DATA_GRID_I18N_PT}
          emptyMessage={
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                Nenhuma viagem encontrada
              </p>
              <p className="text-xs text-muted-foreground">
                Ajuste a busca ou os filtros de status para ver os registros.
              </p>
              {(search || selectedStatuses.length > 0) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('')
                    setSelectedStatuses([])
                  }}
                >
                  Limpar filtros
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
            base: 'min-w-[920px]',
            bodyRow: 'group/row [&>td]:py-2.5',
            footer: '[&>tr:first-child>td]:border-t',
          }}
        >
          {/* Toolbar */}
          <div className="flex items-center gap-2 px-(--frame-panel-header-px) py-(--frame-panel-header-py)">
            <InputGroup className="min-w-0 flex-1 sm:max-w-72">
              <InputGroupAddon align="inline-start">
                <Search aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }))
                }}
                placeholder="Buscar trecho, rodovia ou operador..."
                aria-label="Buscar viagens"
              />
            </InputGroup>

            <div className="ms-auto flex shrink-0 items-center gap-2">
              {/* Filter Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" size="sm">
                    <ListFilter aria-hidden="true" />
                    <span className="max-sm:sr-only">Filtrar</span>
                    {selectedStatuses.length > 0 && (
                      <Badge variant="secondary" size="xs">
                        {selectedStatuses.length}
                      </Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-52 p-3">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">
                        Status
                      </span>
                      {selectedStatuses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedStatuses([])}
                          className="text-xs text-primary hover:underline"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                    {(['concluida', 'processando', 'pendente'] as const).map(
                      (status) => {
                        const checked = selectedStatuses.includes(status)
                        return (
                          <label
                            key={status}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleStatus(status)}
                            />
                            <span>{STATUS_META[status].label}</span>
                          </label>
                        )
                      }
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* Column Visibility */}
              <DataGridColumnVisibility
                table={table}
                trigger={
                  <Button type="button" variant="outline" size="sm">
                    <Settings2 aria-hidden="true" />
                    <span className="max-sm:sr-only">Colunas</span>
                  </Button>
                }
              />
            </div>
          </div>

          <Separator />

          {/* Grid Table */}
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>

          <Separator />

          {/* Pagination Footer */}
          <FrameFooter>
            <DataGridPagination sizes={[5, 10, 16]} />
          </FrameFooter>
        </DataGrid>
      </FramePanel>
    </Frame>
  )
}
