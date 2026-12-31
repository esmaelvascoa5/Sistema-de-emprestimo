'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'

export function DocumentImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = React.useState(false)
  return failed
    ? <p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">Não foi possível carregar esta imagem.</p>
    : <img src={src} alt={alt} onError={() => setFailed(true)} className="max-h-72 w-full rounded object-contain" />
}

export function DocumentPreview({ id, mime }: { id: number; mime: string }) {
  const [open, setOpen] = React.useState(false)
  const src = `/api/admin/comprovativos/${id}`
  return <div className="w-full">
    <Button type="button" size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? 'Fechar pré-visualização' : 'Ver comprovativo'}</Button>
    {open && <div className="mt-3 rounded-lg border bg-background p-2">
      {mime === 'application/pdf'
        ? <iframe title="Comprovativo em PDF" src={src} className="h-96 w-full rounded" />
        : <DocumentImage src={src} alt="Comprovativo de trabalho ou rendimento" />}
    </div>}
  </div>
}
