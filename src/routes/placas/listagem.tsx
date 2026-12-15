import { createFileRoute } from '@tanstack/react-router'
import { PlacasMapView, PlacasTable } from '@/features/placas'

type PlacasSearch = {
  view?: 'table' | 'map'
}

export const Route = createFileRoute('/placas/listagem')({
  validateSearch: (search: Record<string, unknown>): PlacasSearch => ({
    view: search.view === 'map' ? 'map' : 'table',
  }),
  component: PlacasListagemPage,
})

function PlacasListagemPage() {
  const { view } = Route.useSearch()
  return (
    <div className="flex w-full flex-1 flex-col p-4">
      {view === 'map' ? <PlacasMapView /> : <PlacasTable />}
    </div>
  )
}
