import { Trash2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useDeleteTrip } from '../hooks/use-trips'
import type { TripGoPro } from '../types'

interface DeleteTripDialogProps {
  trip: TripGoPro | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteTripDialog({
  trip,
  open,
  onOpenChange,
}: DeleteTripDialogProps) {
  const deleteMutation = useDeleteTrip()

  const handleConfirm = () => {
    if (!trip) return
    deleteMutation.mutate(trip.id, {
      onSuccess: () => onOpenChange(false),
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <Trash2 className="size-5" aria-hidden="true" />
          </div>
          <AlertDialogTitle>Excluir viagem</AlertDialogTitle>
          <AlertDialogDescription>
            Tem certeza que deseja excluir a viagem{' '}
            {trip && (
              <strong className="font-medium text-foreground">
                #{trip.id} — {trip.starting_city || '—'} →{' '}
                {trip.ending_city || '—'}
              </strong>
            )}
            ? Todos os arquivos vinculados também serão removidos. Esta ação não
            pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            Cancelar
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={deleteMutation.isPending}
            onClick={handleConfirm}
          >
            {deleteMutation.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <Trash2 data-icon="inline-start" />
            )}
            Excluir
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
