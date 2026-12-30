'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Loader2Icon, SendIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { replyRestructuring } from '@/app/actions/devedor'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StatusBadge } from '@/components/status-badge'

type Row = { id: number; numeroContrato: string; motivo: string; estado: string; resposta: string | null }
export function RestructuringFollowup({ rows }: { rows: Row[] }) {
  const router = useRouter()
  const [text, setText] = React.useState<Record<number, string>>({})
  const [pending, setPending] = React.useState<number | null>(null)
  if (!rows.length) return null
  async function send(id: number) {
    setPending(id)
    try {
      const result = await replyRestructuring({ id, mensagem: text[id] ?? '' })
      if (result.ok) { toast.success(result.message); router.refresh() } else toast.error(result.error)
    } finally { setPending(null) }
  }
  return <section className="mt-6 space-y-3"><h2 className="font-display text-base font-semibold">Pedidos de renegociação</h2>{rows.map((row) => <article key={row.id} className="rounded-xl border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><strong>Contrato {row.numeroContrato}</strong><StatusBadge status={row.estado}/></div>
    <p className="mt-2 whitespace-pre-wrap text-sm">{row.motivo}</p>
    {row.resposta && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">{row.resposta}</p>}
    {row.estado === 'AGUARDA_DEVEDOR' && <div className="mt-3 space-y-2"><Textarea value={text[row.id] ?? ''} onChange={(e) => setText((current) => ({ ...current, [row.id]: e.target.value }))} minLength={10} maxLength={1000} placeholder="Responda ao pedido de informação (mínimo 10 caracteres)"/><Button disabled={pending === row.id} onClick={() => void send(row.id)}><SendIcon className="size-4"/>{pending === row.id ? <Loader2Icon className="size-4 animate-spin"/> : 'Enviar resposta'}</Button></div>}
  </article>)}</section>
}
