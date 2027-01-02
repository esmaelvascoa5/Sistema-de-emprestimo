'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { respondPaymentExtension } from '@/app/actions/extensions'
import { formatKz } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type Row = { id: number; contrato: string; numeroParcela: number; vencimentoActual: Date | string; dataSolicitada: string; motivo: string; estado: string; nome: string; sobrenome: string; saldo: number; valorProposto: string | null; dataProposta: string | null; proponente: string | null; resposta: string | null }
type Papel = 'CREDOR' | 'DEVEDOR'

function RequestCard({ row, papel }: { row: Row; papel: Papel }) {
  const router = useRouter()
  const [valor, setValor] = React.useState(String(row.valorProposto ?? row.saldo))
  const [data, setData] = React.useState(row.dataProposta ?? row.dataSolicitada)
  const [resposta, setResposta] = React.useState('')
  const [pending, setPending] = React.useState(false)
  const canRespond = papel === 'CREDOR' ? ['PENDENTE', 'AGUARDA_CREDOR'].includes(row.estado) : row.estado === 'AGUARDA_DEVEDOR'
  const hasOffer = Boolean(row.valorProposto && row.proponente && row.proponente !== papel)
  async function respond(acao: 'PROPOR' | 'ACEITAR' | 'RECUSAR') {
    if (resposta.trim().length < 5) { toast.error('Escreva uma mensagem com pelo menos 5 caracteres.'); return }
    setPending(true)
    try {
      const result = await respondPaymentExtension({ id: row.id, papel, acao, resposta,
        ...(acao === 'PROPOR' ? { valor: Number(valor), data } : {}) })
      if (result.ok) { toast.success(result.message); router.refresh() } else toast.error(result.error)
    } catch { toast.error('Não foi possível concluir a negociação. Tente novamente.') }
    finally { setPending(false) }
  }
  return <li className="space-y-3 rounded-xl border bg-card p-5">
    <h2 className="font-semibold">{row.contrato} · prestação {row.numeroParcela}</h2>
    <p className="text-sm text-muted-foreground">{row.nome} {row.sobrenome} · Vencimento: {new Date(row.vencimentoActual).toISOString().slice(0, 10)} · Saldo atual: {formatKz(row.saldo, true)}</p>
    <p className="text-sm">Data solicitada: {row.dataSolicitada}</p>
    <p className="whitespace-pre-wrap text-sm">{row.motivo}</p>
    {row.valorProposto && <div className="rounded-lg border p-3 text-sm">
      <p>Proposta de {row.proponente === 'CREDOR' ? 'credor' : 'devedor'} · {formatKz(row.valorProposto, true)} até {row.dataProposta}</p>
      <p className="mt-1 whitespace-pre-wrap">{row.resposta}</p>
    </div>}
    {!canRespond ? <p className="text-sm text-muted-foreground">A aguardar resposta da outra parte.</p> :
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void respond('PROPOR') }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label htmlFor={'valor-' + row.id}>Novo saldo a pagar (Kz)</Label>
            <Input id={'valor-' + row.id} type="number" min="0.01" step="0.01" required value={valor} onChange={e => setValor(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor={'data-' + row.id}>Nova data</Label>
            <Input id={'data-' + row.id} type="date" required value={data} onChange={e => setData(e.target.value)} /></div>
        </div>
        <div className="space-y-1"><Label htmlFor={'resposta-' + row.id}>Mensagem da negociação</Label>
          <Textarea id={'resposta-' + row.id} required minLength={5} maxLength={1000} value={resposta} onChange={e => setResposta(e.target.value)} /></div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>Enviar proposta</Button>
          {hasOffer && <Button type="button" variant="outline" disabled={pending} onClick={() => void respond('ACEITAR')}>Aceitar proposta recebida</Button>}
          <Button type="button" variant="outline" disabled={pending} onClick={() => void respond('RECUSAR')}>Recusar negociação</Button>
        </div>
      </form>}
  </li>
}

export function ExtensionRequests({ rows, papel }: { rows: Row[]; papel: Papel }) {
  if (!rows.length) return <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Não há negociações de extensão em curso.</p>
  return <ul className="space-y-4">{rows.map(row => <RequestCard key={row.id + ':' + row.estado + ':' + row.valorProposto + ':' + row.dataProposta} row={row} papel={papel}/>)}</ul>
}
