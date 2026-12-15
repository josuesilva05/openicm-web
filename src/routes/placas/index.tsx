import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/placas/')({
  beforeLoad: () => {
    throw redirect({ to: '/placas/listagem' })
  },
})
