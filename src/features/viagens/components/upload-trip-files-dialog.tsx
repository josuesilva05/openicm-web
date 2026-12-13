import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, FileVideo, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/features/auth'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { uploadTripFileChunked } from '../api/trip-gopro.api'
import { tripKeys } from '../hooks/keys'

interface UploadTripFilesDialogProps {
  tripId: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  )
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export function UploadTripFilesDialog({
  tripId,
  open,
  onOpenChange,
}: UploadTripFilesDialogProps) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const inputRef = useRef<HTMLInputElement | null>(null)

  const [files, setFiles] = useState<File[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentFileName, setCurrentFileName] = useState<string | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Prevent browser from navigating away if a file is dropped outside the drop zone
  useEffect(() => {
    if (!open) return
    const preventDrop = (event: globalThis.DragEvent) => {
      if (event.dataTransfer?.types?.includes('Files')) {
        event.preventDefault()
      }
    }
    document.addEventListener('dragover', preventDrop)
    document.addEventListener('drop', preventDrop)
    return () => {
      document.removeEventListener('dragover', preventDrop)
      document.removeEventListener('drop', preventDrop)
    }
  }, [open])

  const addFiles = (incoming: File[]) => {
    if (incoming.length === 0) return
    setFiles((current) => {
      const next = [...current]
      for (const file of incoming) {
        const duplicate = next.some(
          (existing) =>
            existing.name === file.name &&
            existing.size === file.size &&
            existing.lastModified === file.lastModified
        )
        if (!duplicate) next.push(file)
      }
      return next
    })
    setErrorMessage(null)
  }

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(e.target.files ?? []))
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    if (isUploading) return
    addFiles(Array.from(e.dataTransfer?.files ?? []))
  }

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (isUploading && !nextOpen) return
    if (!nextOpen) {
      setFiles([])
      setProgress(0)
      setCurrentFileName(null)
      setCurrentIndex(0)
      setErrorMessage(null)
      setIsDragging(false)
    }
    onOpenChange(nextOpen)
  }

  const handleUpload = async () => {
    if (files.length === 0 || isUploading) return

    setIsUploading(true)
    setProgress(0)
    setErrorMessage(null)

    const totalBytes = Math.max(
      1,
      files.reduce((sum, f) => sum + f.size, 0)
    )
    let completedBytes = 0
    let successCount = 0
    const errors: string[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      setCurrentIndex(i + 1)
      setCurrentFileName(file.name)

      try {
        await uploadTripFileChunked(file, tripId, {
          onProgress: (filePct) => {
            const loaded = completedBytes + (filePct / 100) * file.size
            setProgress(Math.min(100, Math.round((loaded / totalBytes) * 100)))
          },
        })
        completedBytes += file.size
        successCount += 1
        setProgress(
          Math.min(100, Math.round((completedBytes / totalBytes) * 100))
        )
      } catch (err) {
        errors.push(
          `${file.name}: ${getApiErrorMessage(err, 'falha no envio')}`
        )
      }
    }

    await queryClient.invalidateQueries({
      queryKey: tripKeys.detail(user?.uid ?? 'anon', tripId),
    })

    setIsUploading(false)
    setCurrentFileName(null)

    if (errors.length === 0) {
      toast.success(
        successCount === 1
          ? 'Arquivo enviado com sucesso'
          : `${successCount} arquivos enviados com sucesso`
      )
      setFiles([])
      setProgress(0)
      onOpenChange(false)
    } else {
      setErrorMessage(errors.join('\n'))
      if (successCount > 0) {
        toast.warning(
          `${successCount} enviado(s), ${errors.length} com erro.`
        )
      } else {
        toast.error('Falha ao enviar os arquivos.')
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enviar arquivos</DialogTitle>
          <DialogDescription>
            Selecione ou arraste os vídeos GoPro desta viagem. O envio é feito
            em partes com retentativa automática.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {/* Drop zone */}
          <div
            role="button"
            tabIndex={0}
            aria-disabled={isUploading}
            onClick={() => !isUploading && inputRef.current?.click()}
            onKeyDown={(e) => {
              if (!isUploading && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault()
                inputRef.current?.click()
              }
            }}
            onDragEnter={(e) => {
              if (isUploading) return
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragOver={(e) => {
              if (isUploading) return
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={(e) => {
              const related = e.relatedTarget as Node | null
              if (related && e.currentTarget.contains(related)) return
              setIsDragging(false)
            }}
            onDrop={handleDrop}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center transition-colors',
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-border bg-muted/20 hover:bg-muted/40',
              isUploading && 'pointer-events-none opacity-60'
            )}
          >
            <div className="flex size-10 items-center justify-center rounded-lg border bg-background">
              <Upload className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">
                Clique para selecionar ou arraste os arquivos aqui
              </span>
              <span className="text-xs text-muted-foreground">
                Vídeos GoPro (`.mp4`, `.mov`, etc.) — envio fatiado para arquivos grandes
              </span>
            </div>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="video/*,.mp4,.mov,.avi,.mkv"
              className="hidden"
              onChange={handleFileInput}
            />
          </div>

          {/* Selected files list */}
          {files.length > 0 && (
            <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto rounded-lg border p-2">
              {files.map((file, idx) => (
                <div
                  key={`${file.name}-${file.size}-${file.lastModified}`}
                  className="flex items-center gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-xs"
                >
                  <FileVideo
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span
                    className="min-w-0 flex-1 truncate font-medium text-foreground"
                    title={file.name}
                  >
                    {file.name}
                  </span>
                  <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                    {formatFileSize(file.size)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={isUploading}
                    aria-label={`Remover ${file.name}`}
                    onClick={() => removeFile(idx)}
                  >
                    <X />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Upload progress */}
          {isUploading && (
            <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/20 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-foreground">
                  Enviando {currentIndex}/{files.length}: {currentFileName}
                </span>
                <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                  {progress}%
                </span>
              </div>
              <Progress value={progress} className="h-1.5" />
            </div>
          )}

          {errorMessage && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription className="whitespace-pre-line text-xs">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isUploading}
            onClick={() => handleOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={files.length === 0 || isUploading}
            onClick={() => void handleUpload()}
          >
            {isUploading ? (
              <Spinner className="size-4" />
            ) : (
              <Upload data-icon="inline-start" />
            )}
            {isUploading ? 'Enviando...' : 'Fazer upload'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
