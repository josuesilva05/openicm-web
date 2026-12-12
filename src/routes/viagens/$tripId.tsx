import { createFileRoute } from '@tanstack/react-router'
import { TripDetailsPage } from '@/features/viagens'

export const Route = createFileRoute('/viagens/$tripId')({
  component: TripDetailsRoute,
})

function TripDetailsRoute() {
  const { tripId } = Route.useParams()
  return <TripDetailsPage tripId={Number(tripId)} />
}
