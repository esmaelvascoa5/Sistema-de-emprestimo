'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'

async function documentMime(blob: Blob, declared: string) {
  if (declared.startsWith('image/') || declared === 'application/pdf') return declared
  if (declared !== 'application/octet-stream' && declared !== '') return null
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
  const matches = (...prefix: number[]) => prefix.every((byte, index) => bytes[index] === byte)
  if (matches(0x25, 0x50, 0x44, 0x46, 0x2d)) return 'application/pdf'
  if (matches(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (matches(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (matches(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp'
  return null
}

function useDocumentFile(src: string, enabled: boolean) {
  const [file, setFile] = React.useState<{ url: string; type: string } | null>(null)
  const [error, setError] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)
  React.useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let url: string | undefined
    setFile(null)
    setError(false)
    void (async () => {
      try {
        const response = await fetch(src, { signal: controller.signal })
        const declared = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? ''
        if (!response.ok) throw new Error('Documento indisponível')
        const blob = await response.blob()
        const type = await documentMime(blob, declared)
        if (!type) throw new Error('Formato de documento indisponível')
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob.type === type ? blob : new Blob([blob], { type }))
        setFile({ url, type })
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    })()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [src, enabled, attempt])
  return { file, error, retry: () => setAttempt((n) => n + 1) }
}

function FilePreview({ src, alt }: { src: string; alt: string }) {
  const { file, error, retry } = useDocumentFile(src, true)
  if (error) return <div role="status" className="grid gap-2 rounded-lg border p-3 text-sm">
    <p>Não foi possível carregar o documento. Verifique se a sessão continua aberta e tente novamente.</p>
    <Button type="button" size="sm" variant="outline" onClick={retry}>Tentar novamente</Button>
  </div>
  if (!file) return <p role="status" className="text-sm text-muted-foreground">A carregar documento…</p>
  return file.type === 'application/pdf'
    ? <iframe title={alt} src={file.url} className="h-96 w-full rounded" />
    : <img src={file.url} alt={alt} className="max-h-72 w-full rounded object-contain" />
}

export function DocumentImage({ src, alt }: { src: string; alt: string }) {
  return <FilePreview src={src} alt={alt} />
}

export function DocumentPreview({ id }: { id: number; mime: string }) {
  const [open, setOpen] = React.useState(false)
  return <div className="w-full">
    <Button type="button" size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? 'Fechar pré-visualização' : 'Ver comprovativo'}</Button>
    {open && <div className="mt-3 rounded-lg border bg-background p-2">
      <FilePreview src={`/api/admin/comprovativos/${id}`} alt="Comprovativo de trabalho ou rendimento" />
    </div>}
  </div>
}
