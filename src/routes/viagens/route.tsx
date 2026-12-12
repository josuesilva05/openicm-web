import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/viagens')({
  component: ViagensLayout,
})

function ViagensLayout() {
  return <Outlet />
}
