import { useMemo, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CalendarIcon, Plus, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import {
  useCreateTrip,
  useDealerships,
  useUpdateTrip,
} from '../hooks/use-trips'
import type {
  CreateTripPayload,
  TripGoPro,
  UpdateTripPayload,
} from '../types'

interface EditTripDialogProps {
  trip: TripGoPro | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface CreateTripDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function parseInitialDate(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? undefined : date
}

interface TripFormProps {
  trip?: TripGoPro
  onClose: () => void
}

function TripForm({ trip, onClose }: TripFormProps) {
  const isEditMode = Boolean(trip)

  const [date, setDate] = useState<Date | undefined>(() =>
    trip ? parseInitialDate(trip.timestamp) : new Date()
  )
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [startingCity, setStartingCity] = useState(trip?.starting_city ?? '')
  const [endingCity, setEndingCity] = useState(trip?.ending_city ?? '')
  const [serial, setSerial] = useState(trip?.serial ?? '')
  const [dealershipId, setDealershipId] = useState(
    trip?.dealership?.id ? String(trip.dealership.id) : ''
  )

  const dealershipsQuery = useDealerships(true)
  const createMutation = useCreateTrip()
  const updateMutation = useUpdateTrip()
  const isSaving = createMutation.isPending || updateMutation.isPending

  const dealershipOptions = useMemo(() => {
    const list = dealershipsQuery.data?.data ?? []
    if (
      trip?.dealership &&
      !list.some((d) => d.id === trip.dealership?.id)
    ) {
      return [trip.dealership, ...list]
    }
    return list
  }, [dealershipsQuery.data, trip])

  const trimmedSerial = serial.trim()
  const isValid =
    Boolean(date) &&
    startingCity.trim().length > 0 &&
    endingCity.trim().length > 0 &&
    dealershipId.length > 0 &&
    (isEditMode || trimmedSerial.length > 0)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValid || !date) return

    const original = trip ? parseInitialDate(trip.timestamp) : undefined
    const combined = new Date(date)
    combined.setHours(
      original ? original.getHours() : 0,
      original ? original.getMinutes() : 0,
      original ? original.getSeconds() : 0,
      0
    )

    if (trip) {
      const payload: UpdateTripPayload = {
        timestamp: combined.toISOString(),
        starting_city: startingCity.trim(),
        ending_city: endingCity.trim(),
        dealership: { id: Number(dealershipId) },
      }
      if (trimmedSerial) {
        payload.serial = trimmedSerial
      }

      updateMutation.mutate(
        { id: trip.id, payload },
        {
          onSuccess: () => onClose(),
        }
      )
    } else {
      const payload: CreateTripPayload = {
        timestamp: combined.toISOString(),
        starting_city: startingCity.trim(),
        ending_city: endingCity.trim(),
        serial: trimmedSerial,
        dealership: { id: Number(dealershipId) },
      }

      createMutation.mutate(payload, {
        onSuccess: () => onClose(),
      })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>
          {trip ? `Editar viagem #${trip.id}` : 'Nova viagem'}
        </DialogTitle>
        <DialogDescription>
          {trip
            ? 'Atualize as informações da viagem e salve para aplicar as alterações.'
            : 'Preencha os dados abaixo para cadastrar uma nova viagem.'}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="trip-form-date">Data</Label>
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                id="trip-form-date"
                type="button"
                variant="outline"
                className={cn(
                  'w-full justify-start text-left font-normal',
                  !date && 'text-muted-foreground'
                )}
              >
                <CalendarIcon data-icon="inline-start" />
                {date
                  ? format(date, "dd 'de' MMM 'de' yyyy", { locale: ptBR })
                  : 'Selecione uma data'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(next) => {
                  if (next) {
                    setDate(next)
                    setCalendarOpen(false)
                  }
                }}
                locale={ptBR}
                defaultMonth={date}
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="trip-form-starting">Origem</Label>
            <Input
              id="trip-form-starting"
              value={startingCity}
              onChange={(e) => setStartingCity(e.target.value)}
              maxLength={100}
              placeholder="Cidade de origem"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="trip-form-ending">Destino</Label>
            <Input
              id="trip-form-ending"
              value={endingCity}
              onChange={(e) => setEndingCity(e.target.value)}
              maxLength={100}
              placeholder="Cidade de destino"
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="trip-form-dealership">Concessionária</Label>
          <Select value={dealershipId} onValueChange={setDealershipId}>
            <SelectTrigger id="trip-form-dealership" className="w-full">
              <SelectValue
                placeholder={
                  dealershipsQuery.isLoading
                    ? 'Carregando concessionárias...'
                    : 'Selecione uma concessionária'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {dealershipOptions.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {d.name}
                  {d.state ? ` - ${d.state}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="trip-form-serial">
            Número de série{' '}
            {isEditMode && (
              <span className="font-normal text-muted-foreground">
                (opcional)
              </span>
            )}
          </Label>
          <Input
            id="trip-form-serial"
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            maxLength={50}
            placeholder="Serial do equipamento"
            required={!isEditMode}
          />
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSaving}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={!isValid || isSaving}>
          {isSaving ? (
            <Spinner className="size-4" />
          ) : isEditMode ? (
            <Save data-icon="inline-start" />
          ) : (
            <Plus data-icon="inline-start" />
          )}
          {isEditMode ? 'Atualizar' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function EditTripDialog({
  trip,
  open,
  onOpenChange,
}: EditTripDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {trip && (
          <TripForm
            key={trip.id}
            trip={trip}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

export function CreateTripDialog({
  open,
  onOpenChange,
}: CreateTripDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <TripForm onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
