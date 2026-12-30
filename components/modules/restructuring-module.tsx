'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { CheckIcon, Loader2Icon, XIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { decideRestructuring } from '@/app/actions/devedor'

type Row = { id: number; numeroContrato: string; nome: string; sobrenome: string; motivo: string; estado: string; resposta: string | null; criadoEm: Date }

export function RestructuringModule({ rows }: { rows: Row[] }) {
  const router = useRouter()
  const [answers, setAnswers] = React.useState<Record<number, string>>({})
  const [pending, setPending] = React.useState<number | null>(null)
  async function decide(id: number, decisao: 'ACEITE' | 'PEDIR_INFO' | 'RECUSADA' | 'CONCLUIDA') {
    const resposta = answers[id]?.trim() ?? ''
    if (resposta.length < 5) return toast.error('Escreva uma resposta para o requerente.')
    setPending(id)
    try {
      const result = await decideRestructuring({ id, decisao, resposta })
      if (result.ok) { toast.success(result.message); router.refresh() } else toast.error(result.error)
    } finally { setPending(null) }
  }
  if (!rows.length) return <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Não existem pedidos por analisar.</p>
  return <ul className="space-y-4">{rows.map((row) => <li key={row.id} className="rounded-xl border bg-card p-5">
    <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Contrato {row.numeroContrato}</h2><span className="text-xs text-muted-foreground">{row.nome} {row.sobrenome} · {row.estado}</span></div>
    <p className="mt-3 whitespace-pre-wrap text-sm">{row.motivo}</p>
    {row.resposta && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">{row.resposta}</p>}
    <Textarea className="mt-4" value={answers[row.id] ?? ''} onChange={(e) => setAnswers((current) => ({ ...current, [row.id]: e.target.value }))} maxLength={1000} minLength={5} placeholder="Resposta ao requerente (mínimo 5 caracteres)" />
    <div className="mt-3 flex flex-wrap gap-2">
      {row.estado === 'EM_NEGOCIACAO' ? <Button disabled={pending === row.id} onClick={() => void decide(row.id, 'CONCLUIDA')}><CheckIcon className="size-4"/>Encerrar negociação</Button> : <>
        <Button disabled={pending === row.id} onClick={() => void decide(row.id, 'ACEITE')}><CheckIcon className="size-4"/>Iniciar negociação</Button>
        <Button variant="outline" disabled={pending === row.id} onClick={() => void decide(row.id, 'PEDIR_INFO')}>Pedir informação</Button>
        <Button variant="outline" disabled={pending === row.id} onClick={() => void decide(row.id, 'RECUSADA')}><XIcon className="size-4"/>Recusar</Button>
      </>}{pending === row.id && <Loader2Icon className="size-4 animate-spin"/>}
    </div>
  </li>)}</ul>
}
