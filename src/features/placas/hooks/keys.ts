import type { FetchPlacasParams } from '../types'

export const placaKeys = {
  all: ['dev-plate'] as const,
  lists: () => [...placaKeys.all, 'list'] as const,
  list: (params: FetchPlacasParams) => [...placaKeys.lists(), params] as const,
  detail: (id: number) => [...placaKeys.all, 'detail', id] as const,
}
