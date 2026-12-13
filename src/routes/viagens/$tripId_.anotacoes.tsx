import { createFileRoute } from '@tanstack/react-router'
import { AnnotationsWorkspace } from '@/features/anotacoes'

type AnnotationsSearch = {
  view?: 'viewer' | 'table'
  frameId?: number
}

export const Route = createFileRoute('/viagens/$tripId_/anotacoes')({
  validateSearch: (search: Record<string, unknown>): AnnotationsSearch => {
    const rawFrameId = Number(search.frameId)
    return {
      view: search.view === 'table' ? 'table' : 'viewer',
      frameId:
        Number.isFinite(rawFrameId) && rawFrameId > 0 ? rawFrameId : undefined,
    }
  },
  component: TripAnnotationsRoute,
})

function TripAnnotationsRoute() {
  const { tripId } = Route.useParams()
  const { view, frameId } = Route.useSearch()
  return (
    <AnnotationsWorkspace
      tripId={Number(tripId)}
      viewMode={view === 'table' ? 'table' : 'viewer'}
      initialFrameId={frameId}
    />
  )
}
