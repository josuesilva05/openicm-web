import { api } from '@/lib/api'
import { buildPaginationParams } from '@/lib/pagination'
import type { FetchTripsParams, TripGoProResponse } from '../types'

export async function fetchTripsGoPro(
  params: FetchTripsParams
): Promise<TripGoProResponse> {
  const searchParams = buildPaginationParams(params, [
    { id: 'created_at', desc: true },
    { id: 'id', desc: true },
  ])
  searchParams.set('relations', 'dealership')

  const { data } = await api.get<TripGoProResponse>('/trip-gopro', {
    params: searchParams,
  })

  return data
}
