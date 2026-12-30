'use client'

import * as React from 'react'
import { IdCardIcon, UploadIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { uploadOwnDocumentImages } from '@/app/actions/documents'
import { statusMeta } from '@/lib/status'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function OwnKycUpload({
  tipoDocumento,
  status,
  temFrente,
  temVerso,
}: {
  tipoDocumento: string
  status: string
  temFrente: boolean
  temVerso: boolean
}) {
  const [frente, setFrente] = React.useState<File | null>(null)
  const [verso, setVerso] = React.useState<File | null>(null)
  const [pending, setPending] = React.useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!frente && !verso) {
      toast.error('Selecione pelo menos uma imagem.')
      return
    }
    setPending(true)
    try {
      const result = await uploadOwnDocumentImages({ frente: frente ?? undefined, verso: verso ?? undefined })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? 'Documentos enviados para análise.')
      window.location.assign('/entrar?kyc=pendente')
    } catch {
      toast.error('Não foi possível enviar as imagens do documento.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <IdCardIcon className="size-4 text-primary" />
        <h2 className="font-display text-base font-semibold">Verificação de identidade</h2>
        <StatusBadge status={status} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {statusMeta(tipoDocumento).label} · frente {temFrente ? 'recebida' : 'em falta'} · verso {temVerso ? 'recebido' : 'em falta'}.
        Pode atualizar as fotografias para nova análise administrativa.
      </p>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="kyc-front">Frente do documento</Label>
          <Input id="kyc-front" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFrente(event.target.files?.[0] ?? null)} />
          {frente && <p className="truncate text-xs text-muted-foreground">{frente.name}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="kyc-back">Verso do documento</Label>
          <Input id="kyc-back" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setVerso(event.target.files?.[0] ?? null)} />
          {verso && <p className="truncate text-xs text-muted-foreground">{verso.name}</p>}
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2">JPEG, PNG ou WebP até 5 MB por imagem. O envio coloca a conta novamente em análise.</p>
        <div className="sm:col-span-2">
          <Button type="submit" size="sm" disabled={pending}>
            <UploadIcon className="size-4" /> {pending ? 'A enviar…' : 'Enviar para validação'}
          </Button>
        </div>
      </form>
    </section>
  )
}
