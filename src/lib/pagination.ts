export interface SortParam {
  id: string
  desc: boolean
}

export interface PaginationParams {
  page: number
  limit: number
  sortBy: SortParam[]
}

export interface PaginationMeta {
  itemsPerPage: number
  totalItems: number
  currentPage: number
  totalPages: number
  sortBy: Array<[string, 'ASC' | 'DESC']>
}

export interface PaginationLinks {
  current?: string
  previous?: string
  next?: string
  first?: string
  last?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
  links: PaginationLinks
}

/**
 * Monta a query-string no formato esperado pelo backend
 * (`page`, `limit`, `sortBy=coluna:ASC|DESC`).
 */
export function buildPaginationParams(
  params: PaginationParams,
  defaultSort: SortParam[] = []
): URLSearchParams {
  const searchParams = new URLSearchParams()
  searchParams.set('page', String(params.page))
  searchParams.set('limit', String(params.limit))

  const sorts = params.sortBy.length > 0 ? params.sortBy : defaultSort
  for (const sort of sorts) {
    searchParams.append('sortBy', `${sort.id}:${sort.desc ? 'DESC' : 'ASC'}`)
  }

  return searchParams
}
