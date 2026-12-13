import type { FetchTripFilesParams, FetchTripsParams } from '../types'

export const tripKeys = {
  all: ['trip-gopro'] as const,
  lists: () => [...tripKeys.all, 'list'] as const,
  list: (uid: string, params: FetchTripsParams) =>
    [...tripKeys.lists(), uid, params] as const,
  details: () => [...tripKeys.all, 'detail'] as const,
  detail: (uid: string, tripId: number) =>
    [...tripKeys.details(), uid, tripId] as const,
  icm: (uid: string, tripId: number) =>
    [...tripKeys.detail(uid, tripId), 'icm'] as const,
  detections: (uid: string, tripId: number) =>
    [...tripKeys.detail(uid, tripId), 'detections'] as const,
  files: (uid: string, params: FetchTripFilesParams) =>
    [...tripKeys.detail(uid, params.tripId), 'files', params] as const,
  dealerships: () => ['dealerships', 'list'] as const,
}
