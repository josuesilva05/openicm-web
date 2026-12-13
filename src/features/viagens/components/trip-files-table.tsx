'use no memo'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useTable,
  type ColumnDef,
  type PaginationState,
} from '@tanstack/react-table'
import {
  AlertCircle,
  Check,
  Copy,
  FileVideo,
  RefreshCw,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge, type BadgeProps } from '@/components/reui/badge'
import {
  DataGrid,
  dataGridFeatures,
  type DataGridFeatures,
} from '@/components/reui/data-grid/data-grid'
import { DataGridColumnHeader } from '@/components/reui/data-grid/data-grid-column-header'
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
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useRetryUploadFile, useTripFiles } from '../hooks/use-trip-details'
import type { UploadGoproFile } from '../types'
import { UploadTripFilesDialog } from './upload-trip-files-dialog'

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

const FAILED_STATUSES = new Set([
  'FAILED',
  'CANCELLED',
  'PIPELINE_NOT_FOUND',
  'UPLOAD_FAILED',
])

function getStatusBadgeVariant(status: string): BadgeProps['variant'] {
  const upper = status.toUpperCase()
  if (FAILED_STATUSES.has(upper)) return 'destructive-light'
  if (upper === 'COMPLETED' || upper === 'DONE' || upper === 'PROCESSED') {
    return 'success-light'
  }
  if (upper === 'PROCESSING' || upper === 'EXTRACTING' || upper === 'QUEUED') {
    return 'info-light'
  }
  return 'warning-light'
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
    loading: 'Carregando arquivos...',
    empty: 'Nenhum arquivo enviado para esta viagem.',
    rowsPerPage: 'Linhas por página',
    paginationInfo: ({ from, to, count }) => `${from} - ${to} de ${count}`,
    previousPage: 'Página anterior',
    nextPage: 'Próxima página',
    goToPage: (page) => `Ir para página ${page}`,
  },
}

interface TripFilesTableProps {
  tripId: number
}

export function TripFilesTable({ tripId }: TripFilesTableProps) {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })

  const { data, isLoading, isFetching, isError, error, refetch } = useTripFiles({
    tripId,
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
  })

  const retryMutation = useRetryUploadFile(tripId)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const handleCopyPath = useCallback(async (file: UploadGoproFile) => {
    if (!file.path_file) return
    try {
      await navigator.clipboard.writeText(file.path_file)
      setCopiedId(file.id)
      toast.success('Caminho copiado', {
        description: file.path_file,
      })
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null)
        copyTimerRef.current = null
      }, 1500)
    } catch {
      toast.error('Não foi possível copiar o caminho do arquivo.')
    }
  }, [])

  const files = useMemo(() => data?.data ?? [], [data])
  const totalItems = data?.meta.totalItems ?? 0
  const totalPages = data?.meta.totalPages ?? 1
  const currentPage = data?.meta.currentPage ?? pagination.pageIndex + 1

  const columns = useMemo<ColumnDef<DataGridFeatures, UploadGoproFile>[]>(
    () => [
      {
        id: 'name_file',
        accessorKey: 'name_file',
        size: 280,
        enableHiding: false,
        header: ({ column }) => (
          <DataGridColumnHeader title="Arquivo" column={column} />
        ),
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2">
            <IconTile variant="elevated" size="xs" aria-hidden="true">
              <FileVideo />
            </IconTile>
            <span
              className="truncate font-medium text-foreground"
              title={row.original.name_file}
            >
              {row.original.name_file}
            </span>
          </div>
        ),
        meta: {
          headerTitle: 'Arquivo',
          skeleton: (
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-44" />
            </div>
          ),
        },
      },
      {
        id: 'status',
        accessorKey: 'status',
        size: 160,
        header: ({ column }) => (
          <DataGridColumnHeader title="Status" column={column} />
        ),
        cell: ({ row }) => (
          <Badge variant={getStatusBadgeVariant(row.original.status)}>
            {row.original.status}
          </Badge>
        ),
        meta: {
          headerTitle: 'Status',
          skeleton: <Skeleton className="h-5 w-24 rounded-md" />,
        },
      },
      {
        id: 'frames',
        accessorKey: 'frames',
        size: 110,
        header: ({ column }) => (
          <DataGridColumnHeader title="Frames" column={column} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {row.original.frames?.toLocaleString('pt-BR') ?? '0'}
          </span>
        ),
        meta: {
          headerTitle: 'Frames',
          skeleton: <Skeleton className="h-4 w-14" />,
        },
      },
      {
        id: 'duplicate',
        accessorKey: 'duplicate',
        size: 110,
        header: ({ column }) => (
          <DataGridColumnHeader title="Duplicado" column={column} />
        ),
        cell: ({ row }) => (
          <Badge variant={row.original.duplicate ? 'warning-light' : 'secondary'}>
            {row.original.duplicate ? 'Sim' : 'Não'}
          </Badge>
        ),
        meta: {
          headerTitle: 'Duplicado',
          skeleton: <Skeleton className="h-5 w-12 rounded-md" />,
        },
      },
      {
        id: 'created_at',
        accessorKey: 'created_at',
        size: 170,
        header: ({ column }) => (
          <DataGridColumnHeader title="Enviado em" column={column} />
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground tabular-nums">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
        meta: {
          headerTitle: 'Enviado em',
          skeleton: <Skeleton className="h-4 w-28" />,
        },
      },
      {
        id: 'actions',
        size: 88,
        enableHiding: false,
        enableSorting: false,
        header: () => null,
        cell: ({ row }) => {
          const file = row.original
          const canRetry = FAILED_STATUSES.has(file.status.toUpperCase())
          return (
            <div className="flex items-center justify-end gap-1">
              {canRetry && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Reprocessar ${file.name_file}`}
                      disabled={retryMutation.isPending}
                      onClick={() => retryMutation.mutate(file.id)}
                      className="text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
                    >
                      <RefreshCw
                        className={cn(
                          retryMutation.isPending && 'animate-spin'
                        )}
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    Reprocessar vídeo
                  </TooltipContent>
                </Tooltip>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={!file.path_file}
                    aria-label={
                      copiedId === file.id
                        ? `Caminho de ${file.name_file} copiado`
                        : `Copiar caminho de ${file.name_file}`
                    }
                    onClick={() => handleCopyPath(file)}
                    className={cn(
                      'text-muted-foreground hover:text-primary',
                      copiedId === file.id &&
                        'text-emerald-600 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-400'
                    )}
                  >
                    {copiedId === file.id ? <Check /> : <Copy />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  {copiedId === file.id ? 'Copiado!' : 'Copiar caminho'}
                </TooltipContent>
              </Tooltip>
            </div>
          )
        },
        meta: {
          headerClassName: 'text-end',
          cellClassName: 'text-end',
          skeleton: <Skeleton className="ms-auto h-6 w-12" />,
        },
      },
    ],
    [retryMutation, copiedId, handleCopyPath]
  )

  const table = useTable({
    features: dataGridFeatures,
    data: files,
    columns,
    getRowId: (row) => String(row.id),
    manualPagination: true,
    rowCount: totalItems,
    state: { pagination },
    onPaginationChange: (updater) => {
      setPagination((prev) =>
        typeof updater === 'function' ? updater(prev) : updater
      )
    },
  })

  return (
    <Frame dense className="w-full">
      <FrameHeader className="flex-row items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <FrameTitle className="text-base">Arquivos da viagem</FrameTitle>
          <FrameDescription className="text-xs">
            Vídeos enviados e status de extração dos frames GoPro.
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

          <Button
            type="button"
            size="sm"
            onClick={() => setUploadOpen(true)}
          >
            <Upload data-icon="inline-start" />
            <span className="max-sm:sr-only">Fazer upload</span>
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
                  {getApiErrorMessage(
                    error,
                    'Erro ao carregar arquivos da viagem.'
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
          recordCount={totalItems}
          isLoading={isLoading}
          i18n={DATA_GRID_I18N_PT}
          tableLayout={{
            dense: true,
            headerBackground: true,
            headerBorder: true,
            rowBorder: true,
          }}
        >
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>

          <Separator />

          <FrameFooter>
            <DataGridPagination
              sizes={[10, 25, 50]}
              info={`${totalItems} ${totalItems === 1 ? 'arquivo' : 'arquivos'} · Página ${currentPage} de ${totalPages}`}
            />
          </FrameFooter>
        </DataGrid>
      </FramePanel>

      <UploadTripFilesDialog
        tripId={tripId}
        open={uploadOpen}
        onOpenChange={setUploadOpen}
      />
    </Frame>
  )
}
