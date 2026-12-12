import { createFileRoute } from '@tanstack/react-router'
import { ViagensTable } from '@/features/viagens'

export const Route = createFileRoute('/viagens/')({
  component: ViagensPage,
})

function ViagensPage() {
  return (
    <div className="flex w-full flex-1 flex-col p-4">
      <ViagensTable />
    </div>
  )
}
