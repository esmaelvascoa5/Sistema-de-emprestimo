'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { CheckIcon, XIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { decidePaymentExtension } from '@/app/actions/extensions'
import { formatKz } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

type Row = { id: number; contrato: string; numeroParcela: number; vencimentoActual: Date | string; dataSolicitada: string; motivo: string; estado: string; devedor: string; sobrenome: string; valorEncargo: string; valorTotal: string }

export function ExtensionRequests({ rows }: { rows: Row[] }) {
  const router = useRouter()
  const [reply, setReply] = React.useState<Record<number, string>>({})
  const [pending, setPending] = React.useState<number | null>(null)
  async function decide(id: number, aceitar: boolean) {
    const resposta = reply[id]?.trim() || (aceitar ? 'Extensão aceite.' : '')
    if (!aceitar && resposta.length < 5) return toast.error('Explique o motivo da recusa.')
    setPending(id)
    try {
      const result = await decidePaymentExtension({ id, aceitar, resposta })
      if (result.ok) { toast.success(result.message); router.refresh() } else toast.error(result.error)
    } finally { setPending(null) }
  }
  if (!rows.length) return <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Não há pedidos de extensão pendentes.</p>
  return <ul className="space-y-4">{rows.map((row) => <li key={row.id} className="rounded-xl border bg-card p-5">
    <h2 className="font-semibold">{row.contrato} · prestação {row.numeroParcela}</h2>
    <p className="mt-1 text-sm text-muted-foreground">Devedor: {row.devedor} {row.sobrenome}. Vencimento: {new Date(row.vencimentoActual).toISOString().slice(0, 10)}. Nova data pedida: {row.dataSolicitada}.</p>
    <p className="mt-3 whitespace-pre-wrap text-sm">{row.motivo}</p>
    <p className="mt-2 text-sm">Encargo proposto {formatKz(row.valorEncargo, true)} · Total proposto {formatKz(row.valorTotal, true)}</p>
    <Textarea className="mt-3" value={reply[row.id] ?? ''} onChange={(e) => setReply((old) => ({ ...old, [row.id]: e.target.value }))} placeholder="Resposta ao devedor" maxLength={1000} />
    <div className="mt-3 flex gap-2">
      <Button disabled={pending === row.id} onClick={() => void decide(row.id, true)}><CheckIcon className="size-4"/>Aceitar nova data</Button>
      <Button variant="outline" disabled={pending === row.id || (reply[row.id]?.trim().length ?? 0) < 5} onClick={() => void decide(row.id, false)}><XIcon className="size-4"/>Recusar e advertir</Button>
    </div>
  </li>)}</ul>
}
