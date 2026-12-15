'use no memo'

import { useMemo, useState } from 'react'
import {
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table'
import {
  AlertCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings2,
  Signpost,
  Trash2,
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api'
import { usePlacas } from '../hooks/use-placas'
import { parsePlacaCoords, type Placa } from '../types'
import { DeletePlacaDialog } from './delete-placa-dialog'
import { PlacaFormDialog } from './placa-form-dialog'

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
    loading: 'Carregando placas...',
    empty: 'Nenhuma placa encontrada.',
    rowsPerPage: 'Linhas por página',
    paginationInfo: ({ from, to, count }) => `${from} - ${to} de ${count}`,
    previousPage: 'Página anterior',
    nextPage: 'Próxima página',
    goToPage: (page) => `Ir para página ${page}`,
  },
}

const DEFAULT_SORTING: SortingState = [{ id: 'id', desc: true }]

export function PlacasTable() {
  const [search, setSearch] = useState('')
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING)
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 15,
  })
  const [createOpen, setCreateOpen] = useState(false)
  const [editingPlaca, setEditingPlaca] = useState<Placa | null>(null)
  const [deletingPlaca, setDeletingPlaca] = useState<Placa | null>(null)

  const { data, isLoading, isError, error, refetch } = usePlacas({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    sortBy: sorting,
  })

  const placas = useMemo(() => data?.data ?? [], [data])
  const totalItems = data?.meta.totalItems ?? 0
  const totalPages = data?.meta.totalPages ?? 1
  const currentPage = data?.meta.currentPage ?? pagination.pageIndex + 1

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return placas
    return placas.filter(
      (item) =>
        (item.serial ?? '').toLowerCase().includes(q) ||
        (item.rodovia ?? '').toLowerCase().includes(q) ||
        (item.classe ?? '').toLowerCase().includes(q) ||
        (item.natureza ?? '').toLowerCase().includes(q) ||
        (item.lado ?? '').toLowerCase().includes(q) ||
        (item.lote ?? '').toLowerCase().includes(q)
    )
  }, [placas, search])

  const columns = useMemo<ColumnDef<DataGridFeatures, Placa>[]>(
    () => [
      {
        id: 'serial',
        accessorKey: 'serial',
        size: 160,
        enableHiding: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="Código" column={column} />
        ),
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2">
            <IconTile variant="elevated" size="xs" aria-hidden="true">
              <Signpost />
            </IconTile>
            <button
              type="button"
              onClick={() => setEditingPlaca(row.original)}
              className="min-w-0 cursor-pointer truncate font-mono text-xs font-medium text-foreground underline-offset-2 transition-colors hover:text-primary hover:underline tabular-nums"
              title={row.original.serial || `#${row.original.id}`}
            >
              {row.original.serial || `#${row.original.id}`}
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
              {totalItems.toLocaleString('pt-BR')}{' '}
              {totalItems === 1 ? 'placa' : 'placas'}
            </span>
          </span>
        ),
        meta: {
          headerTitle: 'Código',
          skeleton: (
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-16" />
            </div>
          ),
        },
      },
      {
        id: 'rodovia',
        accessorKey: 'rodovia',
        size: 136,
        header: ({ column }) => (
          <DataGridColumnHeader title="Rodovia" column={column} />
        ),
        cell: ({ row }) => (
          <span className="block truncate whitespace-nowrap font-medium text-foreground">
            {row.original.rodovia || '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Rodovia',
          skeleton: <Skeleton className="h-4 w-16" />,
        },
      },
      {
        id: 'km_inicial',
        accessorKey: 'km_inicial',
        size: 132,
        header: ({ column }) => (
          <DataGridColumnHeader title="Km" column={column} />
        ),
        cell: ({ row }) => {
          const ini = row.original.km_inicial?.trim()
          const fim = row.original.km_final?.trim()
          const label =
            ini && fim && fim !== ini ? `${ini} – ${fim}` : ini || fim || '—'
          return (
            <span className="block truncate whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
              {label}
            </span>
          )
        },
        meta: {
          headerTitle: 'Km',
          skeleton: <Skeleton className="h-4 w-20" />,
        },
      },
      {
        id: 'lado',
        accessorKey: 'lado',
        size: 120,
        header: ({ column }) => (
          <DataGridColumnHeader title="Lado" column={column} />
        ),
        cell: ({ row }) =>
          row.original.lado ? (
            <Badge variant="secondary" className="max-w-full truncate">
              {row.original.lado}
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
        meta: {
          headerTitle: 'Lado',
          skeleton: <Skeleton className="h-5 w-16" />,
        },
      },
      {
        id: 'classe',
        accessorKey: 'classe',
        size: 164,
        header: ({ column }) => (
          <DataGridColumnHeader title="Classe" column={column} />
        ),
        cell: ({ row }) =>
          row.original.classe ? (
            <Badge variant="info-light" className="max-w-full truncate">
              {row.original.classe}
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
        meta: {
          headerTitle: 'Classe',
          skeleton: <Skeleton className="h-5 w-16" />,
        },
      },
      {
        id: 'sentido',
        accessorKey: 'sentido',
        size: 112,
        header: ({ column }) => (
          <DataGridColumnHeader title="Sentido" column={column} />
        ),
        cell: ({ row }) => (
          <span className="block truncate whitespace-nowrap text-muted-foreground">
            {row.original.sentido || '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Sentido',
          skeleton: <Skeleton className="h-4 w-14" />,
        },
      },
      {
        id: 'lote',
        accessorKey: 'lote',
        size: 185,
        header: ({ column }) => (
          <DataGridColumnHeader title="Lote" column={column} />
        ),
        cell: ({ row }) => (
          <span className="block truncate whitespace-nowrap text-muted-foreground">
            {row.original.lote || '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Lote',
          skeleton: <Skeleton className="h-4 w-14" />,
        },
      },
      {
        id: 'coordenadas',
        accessorFn: (row) => `${row.latitude ?? ''},${row.longitude ?? ''}`,
        enableSorting: false,
        size: 170,
        header: ({ column }) => (
          <DataGridColumnHeader title="Coordenadas" column={column} />
        ),
        cell: ({ row }) => {
          const coords = parsePlacaCoords(row.original)
          return (
            <span className="block truncate whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
              {coords ? `${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}` : '—'}
            </span>
          )
        },
        meta: {
          headerTitle: 'Coordenadas',
          headerClassName:
            'bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          cellClassName:
            'bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          skeleton: <Skeleton className="h-4 w-28" />,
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
                aria-label={`Ações para placa ${row.original.serial || `#${row.original.id}`}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onSelect={() => setEditingPlaca(row.original)}
              >
                <Pencil />
                Editar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDeletingPlaca(row.original)}
              >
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
    [totalItems]
  )

  const table = useTable({
    features: dataGridFeatures,
    data: filteredData,
    columns,
    getRowId: (row) => String(row.id),
    manualPagination: true,
    manualSorting: true,
    rowCount: totalItems,
    state: {
      sorting,
      pagination,
    },
    initialState: {
      columnPinning: {
        start: ['serial'],
        end: ['actions'],
      },
    },
    onSortingChange: (updater) => {
      setSorting((prev) =>
        typeof updater === 'function' ? updater(prev) : updater
      )
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    onPaginationChange: setPagination,
  })

  return (
    <Frame dense className="w-full">
      <FrameHeader className="flex-row items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <FrameTitle className="text-base">Placas</FrameTitle>
          <FrameDescription className="text-xs">
            Gerencie o cadastro de placas de sinalização vertical das rodovias.
          </FrameDescription>
        </div>

        <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          <span className="max-sm:sr-only">Nova placa</span>
        </Button>
      </FrameHeader>

      <FramePanel className="p-0">
        {isError && (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {getApiErrorMessage(error, 'Erro ao carregar placas da API.')}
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
          recordCount={search.trim() ? filteredData.length : totalItems}
          isLoading={isLoading}
          i18n={DATA_GRID_I18N_PT}
          emptyMessage={
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                Nenhuma placa encontrada
              </p>
              <p className="text-xs text-muted-foreground">
                Ajuste a busca ou cadastre uma nova placa para começar.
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
            base: 'min-w-[960px]',
            bodyRow: 'group/row [&>td]:py-2.5',
            footer: '[&>tr:first-child>td]:border-t',
          }}
        >
          {/* Toolbar */}
          <div className="flex items-center gap-2 px-(--frame-panel-header-px) py-(--frame-panel-header-py)">
            <InputGroup className="min-w-0 flex-1 sm:max-w-sm">
              <InputGroupAddon align="inline-start">
                <Search aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, rodovia ou classe..."
                aria-label="Buscar placas"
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

          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>

          <Separator />

          <FrameFooter>
            <DataGridPagination
              sizes={[10, 15, 25, 50, 100]}
              info={`${totalItems.toLocaleString('pt-BR')} ${totalItems === 1 ? 'placa' : 'placas'} · Página ${currentPage} de ${totalPages}`}
            />
          </FrameFooter>
        </DataGrid>
      </FramePanel>

      <PlacaFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
      />

      <PlacaFormDialog
        placa={editingPlaca}
        open={editingPlaca !== null}
        onOpenChange={(open) => {
          if (!open) setEditingPlaca(null)
        }}
      />

      <DeletePlacaDialog
        placa={deletingPlaca}
        open={deletingPlaca !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingPlaca(null)
        }}
      />
    </Frame>
  )
}
