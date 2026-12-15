import { useState, type FormEvent } from 'react'
import { Plus, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useCreatePlaca, useUpdatePlaca } from '../hooks/use-placas'
import type { CreatePlacaPayload, Placa } from '../types'

interface PlacaFormDialogProps {
  placa?: Placa | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function PlacaForm({
  placa,
  onClose,
}: {
  placa?: Placa | null
  onClose: () => void
}) {
  const isEditMode = Boolean(placa)

  const [serial, setSerial] = useState(placa?.serial ?? '')
  const [rodovia, setRodovia] = useState(placa?.rodovia ?? '')
  const [kmInicial, setKmInicial] = useState(placa?.km_inicial ?? '')
  const [kmFinal, setKmFinal] = useState(placa?.km_final ?? '')
  const [lote, setLote] = useState(placa?.lote ?? '')
  const [natureza, setNatureza] = useState(placa?.natureza ?? '')
  const [classe, setClasse] = useState(placa?.classe ?? '')
  const [sentido, setSentido] = useState(placa?.sentido ?? '')
  const [lado, setLado] = useState(placa?.lado ?? '')
  const [faixa, setFaixa] = useState(placa?.faixa ?? '')
  const [comprimento, setComprimento] = useState(
    placa?.comprimento != null ? String(placa.comprimento) : ''
  )
  const [largura, setLargura] = useState(
    placa?.largura != null ? String(placa.largura) : ''
  )
  const [espessura, setEspessura] = useState(placa?.espessura ?? '')
  const [latitude, setLatitude] = useState(
    placa?.latitude != null ? String(placa.latitude) : ''
  )
  const [longitude, setLongitude] = useState(
    placa?.longitude != null ? String(placa.longitude) : ''
  )
  const [observacoes, setObservacoes] = useState(placa?.observacoes ?? '')

  const createMutation = useCreatePlaca()
  const updateMutation = useUpdatePlaca()
  const isSaving = createMutation.isPending || updateMutation.isPending

  const isValid = serial.trim().length > 0 && rodovia.trim().length > 0

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValid) return

    const payload: CreatePlacaPayload = {
      serial: serial.trim(),
      rodovia: rodovia.trim(),
      km_inicial: kmInicial.trim(),
      km_final: kmFinal.trim(),
      lote: lote.trim(),
      natureza: natureza.trim(),
      classe: classe.trim(),
      sentido: sentido.trim(),
      lado: lado.trim(),
      faixa: faixa.trim(),
      comprimento: Number(comprimento) || 0,
      largura: Number(largura) || 0,
      espessura: espessura.trim(),
      latitude: Number(latitude) || 0,
      longitude: Number(longitude) || 0,
      observacoes: observacoes.trim(),
    }

    if (placa) {
      updateMutation.mutate(
        { id: placa.id, payload },
        { onSuccess: () => onClose() }
      )
    } else {
      createMutation.mutate(payload, { onSuccess: () => onClose() })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>
          {placa ? `Editar placa ${placa.serial || `#${placa.id}`}` : 'Nova placa'}
        </DialogTitle>
        <DialogDescription>
          {placa
            ? 'Atualize os dados da placa de sinalização.'
            : 'Preencha as informações para cadastrar uma nova placa.'}
        </DialogDescription>
      </DialogHeader>

      <div className="grid max-h-[60vh] gap-3 overflow-y-auto pr-1">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-serial">Código</Label>
            <Input
              id="placa-serial"
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              placeholder="Ex.: R-19"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-rodovia">Rodovia</Label>
            <Input
              id="placa-rodovia"
              value={rodovia}
              onChange={(e) => setRodovia(e.target.value)}
              placeholder="Ex.: BR-163"
              required
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-km-ini">Km inicial</Label>
            <Input
              id="placa-km-ini"
              value={kmInicial}
              onChange={(e) => setKmInicial(e.target.value)}
              placeholder="0.000"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-km-fim">Km final</Label>
            <Input
              id="placa-km-fim"
              value={kmFinal}
              onChange={(e) => setKmFinal(e.target.value)}
              placeholder="0.000"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-lote">Lote</Label>
            <Input
              id="placa-lote"
              value={lote}
              onChange={(e) => setLote(e.target.value)}
              placeholder="Ex.: Lote 01"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-lado">Lado</Label>
            <Input
              id="placa-lado"
              value={lado}
              onChange={(e) => setLado(e.target.value)}
              placeholder="Direito / Esquerdo"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-sentido">Sentido</Label>
            <Input
              id="placa-sentido"
              value={sentido}
              onChange={(e) => setSentido(e.target.value)}
              placeholder="Norte / Sul"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-faixa">Faixa</Label>
            <Input
              id="placa-faixa"
              value={faixa}
              onChange={(e) => setFaixa(e.target.value)}
              placeholder="Faixa"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-natureza">Natureza</Label>
            <Input
              id="placa-natureza"
              value={natureza}
              onChange={(e) => setNatureza(e.target.value)}
              placeholder="Regulamentação / Advertência"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-classe">Classe</Label>
            <Input
              id="placa-classe"
              value={classe}
              onChange={(e) => setClasse(e.target.value)}
              placeholder="Ex.: Tipo I"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-comp">Comprimento</Label>
            <Input
              id="placa-comp"
              type="number"
              step="any"
              value={comprimento}
              onChange={(e) => setComprimento(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-larg">Largura</Label>
            <Input
              id="placa-larg"
              type="number"
              step="any"
              value={largura}
              onChange={(e) => setLargura(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-esp">Espessura</Label>
            <Input
              id="placa-esp"
              value={espessura}
              onChange={(e) => setEspessura(e.target.value)}
              placeholder="Ex.: 2mm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-lat">Latitude</Label>
            <Input
              id="placa-lat"
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="-15.60100"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="placa-lon">Longitude</Label>
            <Input
              id="placa-lon"
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="-56.09700"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="placa-obs">Observações</Label>
          <Textarea
            id="placa-obs"
            rows={2}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Notas adicionais sobre a placa..."
          />
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={onClose}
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

export function PlacaFormDialog({
  placa,
  open,
  onOpenChange,
}: PlacaFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {open && (
          <PlacaForm
            key={placa?.id ?? 'new'}
            placa={placa}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
