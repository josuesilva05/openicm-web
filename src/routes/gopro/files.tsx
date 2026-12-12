import { createFileRoute } from '@tanstack/react-router'
import { ViagensTable } from '@/components/viagens/viagens-table'

export const Route = createFileRoute('/gopro/files')({
  component: ViagensPage,
})

function ViagensPage() {
  return (
    <div className="flex w-full flex-1 flex-col p-4">
      <ViagensTable />
    </div>
  )
}
