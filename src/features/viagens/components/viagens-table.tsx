'use no memo'

import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table'
import {
  AlertCircle,
  Camera,
  Eye,
  ListFilter,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
  Settings2,
  SquareDashedMousePointer,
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
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useTrips } from '../hooks/use-trips'
import type { TripGoPro } from '../types'
import { DeleteTripDialog } from './delete-trip-dialog'
import { EditTripDialog } from './edit-trip-dialog'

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

function formatCity(value: string | null | undefined): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : '—'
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

const DEFAULT_SORTING: SortingState = [
  { id: 'created_at', desc: true },
  { id: 'id', desc: true },
]

export function ViagensTable() {
  const [search, setSearch] = useState('')
  const [selectedDealerships, setSelectedDealerships] = useState<string[]>([])
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING)
  const [editingTrip, setEditingTrip] = useState<TripGoPro | null>(null)
  const [deletingTrip, setDeletingTrip] = useState<TripGoPro | null>(null)
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 15,
  })

  const { data, isLoading, isFetching, isError, error, refetch } = useTrips({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    sortBy: sorting,
  })

  const trips = useMemo(() => data?.data ?? [], [data])
  const totalItems = data?.meta.totalItems ?? 0
  const totalPages = data?.meta.totalPages ?? 1
  const currentPage = data?.meta.currentPage ?? pagination.pageIndex + 1

  const dealershipOptions = useMemo(() => {
    const names = new Set<string>()
    for (const trip of trips) {
      if (trip.dealership?.name) {
        names.add(trip.dealership.name)
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [trips])

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    return trips.filter((item) => {
      const dealershipName = item.dealership?.name ?? ''
      if (
        selectedDealerships.length > 0 &&
        !selectedDealerships.includes(dealershipName)
      ) {
        return false
      }
      if (!q) return true
      return (
        String(item.id).includes(q) ||
        item.starting_city.toLowerCase().includes(q) ||
        item.ending_city.toLowerCase().includes(q) ||
        dealershipName.toLowerCase().includes(q) ||
        (item.dealership?.state ?? '').toLowerCase().includes(q)
      )
    })
  }, [trips, search, selectedDealerships])

  const hasClientFilters = Boolean(search.trim() || selectedDealerships.length)

  const columns = useMemo<ColumnDef<DataGridFeatures, TripGoPro>[]>(
    () => [
      {
        id: 'id',
        accessorKey: 'id',
        size: 84,
        enableHiding: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="ID" column={column} />
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <IconTile variant="elevated" size="xs" aria-hidden="true">
              <Camera />
            </IconTile>
            <Link
              to="/viagens/$tripId"
              params={{ tripId: String(row.original.id) }}
              className="font-mono text-xs font-medium text-foreground underline-offset-2 transition-colors hover:text-primary hover:underline tabular-nums"
            >
              #{row.original.id}
            </Link>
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
              {totalItems} {totalItems === 1 ? 'viagem' : 'viagens'}
            </span>
          </span>
        ),
        meta: {
          headerTitle: 'ID',
          skeleton: (
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-10" />
            </div>
          ),
        },
      },
      {
        id: 'starting_city',
        accessorKey: 'starting_city',
        size: 220,
        header: ({ column }) => (
          <DataGridColumnHeader title="Origem" column={column} />
        ),
        cell: ({ row }) => {
          const city = formatCity(row.original.starting_city)
          return (
            <span
              className={cn(
                'block truncate font-medium',
                city === '—' ? 'text-muted-foreground' : 'text-foreground'
              )}
              title={city === '—' ? undefined : city}
            >
              {city}
            </span>
          )
        },
        meta: {
          headerTitle: 'Origem',
          skeleton: <Skeleton className="h-4 w-36" />,
        },
      },
      {
        id: 'ending_city',
        accessorKey: 'ending_city',
        size: 220,
        header: ({ column }) => (
          <DataGridColumnHeader title="Destino" column={column} />
        ),
        cell: ({ row }) => {
          const city = formatCity(row.original.ending_city)
          return (
            <span
              className={cn(
                'block truncate',
                city === '—' ? 'text-muted-foreground' : 'text-foreground'
              )}
              title={city === '—' ? undefined : city}
            >
              {city}
            </span>
          )
        },
        meta: {
          headerTitle: 'Destino',
          skeleton: <Skeleton className="h-4 w-36" />,
        },
      },
      {
        id: 'dealership',
        accessorFn: (row) => row.dealership?.name ?? '',
        size: 196,
        enableSorting: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="Concessionária" column={column} />
        ),
        cell: ({ row }) => {
          const name = row.original.dealership?.name
          return name ? (
            <Badge variant="secondary" className="max-w-full truncate">
              {name}
            </Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          )
        },
        meta: {
          headerTitle: 'Concessionária',
          skeleton: <Skeleton className="h-5 w-32" />,
        },
      },
      {
        id: 'state',
        accessorFn: (row) => row.dealership?.state ?? '',
        size: 164,
        enableSorting: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="Estado" column={column} />
        ),
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">
            {row.original.dealership?.state || '—'}
          </span>
        ),
        meta: {
          headerTitle: 'Estado',
          skeleton: <Skeleton className="h-4 w-28" />,
        },
      },
      {
        id: 'timestamp',
        accessorKey: 'timestamp',
        size: 164,
        header: ({ column }) => (
          <DataGridColumnHeader title="Data da viagem" column={column} />
        ),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help whitespace-nowrap tabular-nums">
                {formatDateTime(row.original.timestamp)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">{row.original.timestamp}</TooltipContent>
          </Tooltip>
        ),
        meta: {
          headerTitle: 'Data da viagem',
          skeleton: <Skeleton className="h-4 w-28" />,
        },
      },
      {
        id: 'created_at',
        accessorKey: 'created_at',
        size: 164,
        header: ({ column }) => (
          <DataGridColumnHeader title="Criado em" column={column} />
        ),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help whitespace-nowrap font-medium text-foreground tabular-nums">
                {formatDateTime(row.original.created_at)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">{row.original.created_at}</TooltipContent>
          </Tooltip>
        ),
        meta: {
          headerTitle: 'Criado em',
          headerClassName:
            'bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          cellClassName:
            'bg-muted/60 dark:bg-muted/30 border-x border-x-border',
          skeleton: <Skeleton className="h-4 w-28" />,
        },
      },
      {
        id: 'updated_at',
        accessorKey: 'updated_at',
        size: 164,
        header: ({ column }) => (
          <DataGridColumnHeader title="Atualizado em" column={column} />
        ),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help whitespace-nowrap text-muted-foreground tabular-nums">
                {formatDateTime(row.original.updated_at)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">{row.original.updated_at}</TooltipContent>
          </Tooltip>
        ),
        meta: {
          headerTitle: 'Atualizado em',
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
                aria-label={`Ações para viagem #${row.original.id}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem asChild>
                <Link
                  to="/viagens/$tripId"
                  params={{ tripId: String(row.original.id) }}
                >
                  <Eye />
                  Detalhes
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  to="/viagens/$tripId/anotacoes"
                  params={{ tripId: String(row.original.id) }}
                >
                  <SquareDashedMousePointer />
                  Anotações
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => setEditingTrip(row.original)}
              >
                <Pencil />
                Editar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDeletingTrip(row.original)}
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
        start: ['id'],
        end: ['actions'],
      },
      columnVisibility: {
        updated_at: false,
      },
    },
    onSortingChange: (updater) => {
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
      setSorting(updater)
    },
    onPaginationChange: setPagination,
  })

  function toggleDealership(name: string) {
    setSelectedDealerships((prev) =>
      prev.includes(name)
        ? prev.filter((item) => item !== name)
        : [...prev, name]
    )
  }

  return (
    <Frame dense className="w-full">
      <FrameHeader className="flex-row items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-px">
          <FrameTitle className="text-base">Viagens</FrameTitle>
          <FrameDescription className="text-xs">
            Gerencie as viagens gravadas pelas câmeras GoPro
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

      <FramePanel className="p-0">
        {isError && (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {getApiErrorMessage(error, 'Erro ao carregar viagens da API.')}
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
          recordCount={hasClientFilters ? filteredData.length : totalItems}
          isLoading={isLoading}
          i18n={DATA_GRID_I18N_PT}
          emptyMessage={
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                Nenhuma viagem encontrada
              </p>
              <p className="text-xs text-muted-foreground">
                Ajuste a busca ou os filtros de concessionária para ver os
                registros.
              </p>
              {hasClientFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('')
                    setSelectedDealerships([])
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
            base: 'min-w-[1040px]',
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
                placeholder="Buscar origem, destino ou concessionária..."
                aria-label="Buscar viagens"
              />
            </InputGroup>

            <div className="ms-auto flex shrink-0 items-center gap-2">
              {/* Filter Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" size="sm">
                    <ListFilter data-icon="inline-start" />
                    <span className="max-sm:sr-only">Filtrar</span>
                    {selectedDealerships.length > 0 && (
                      <Badge variant="secondary">
                        {selectedDealerships.length}
                      </Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-60 p-3">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">
                        Concessionária
                      </span>
                      {selectedDealerships.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedDealerships([])}
                          className="text-xs text-primary hover:underline"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                    {dealershipOptions.length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Nenhuma concessionária nesta página.
                      </span>
                    ) : (
                      dealershipOptions.map((name) => {
                        const checked = selectedDealerships.includes(name)
                        return (
                          <label
                            key={name}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleDealership(name)}
                            />
                            <span className="truncate">{name}</span>
                          </label>
                        )
                      })
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* Column Visibility */}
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

          {/* Grid Table */}
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>

          <Separator />

          {/* Pagination Footer */}
          <FrameFooter>
            <DataGridPagination
              sizes={[5, 10, 15, 20, 50]}
              info={`${totalItems} ${totalItems === 1 ? 'viagem' : 'viagens'} · Página ${currentPage} de ${totalPages}`}
            />
          </FrameFooter>
        </DataGrid>
      </FramePanel>

      <EditTripDialog
        trip={editingTrip}
        open={editingTrip !== null}
        onOpenChange={(open) => {
          if (!open) setEditingTrip(null)
        }}
      />

      <DeleteTripDialog
        trip={deletingTrip}
        open={deletingTrip !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTrip(null)
        }}
      />
    </Frame>
  )
}
