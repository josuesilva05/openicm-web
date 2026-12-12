import type { FetchTripsParams } from '../types'

export const tripKeys = {
  all: ['trip-gopro'] as const,
  lists: () => [...tripKeys.all, 'list'] as const,
  list: (uid: string, params: FetchTripsParams) =>
    [...tripKeys.lists(), uid, params] as const,
}
