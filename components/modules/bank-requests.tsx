'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { completeBankRequest, prepareSimulatedBankAccount } from '@/app/actions/bank-requests'
import { sweetAlert } from '@/components/sweet-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StatusBadge } from '@/components/status-badge'
import { ActionButton } from '@/components/action-button'
import { reviewDocument, verifyDocumentNumber } from '@/app/actions/documents'
import { reviewIncomeDocument } from '@/app/actions/income-documents'
import { ibanFromAngolanNba } from '@/lib/angolan-iban'

type Identity = { id: number; tipo: string; numero: string; status: string }
type Proof = { id: number; tipo: string; status: string }
type Row = { id: number; name: string; sobrenome: string; banco: string; estado: string; criadoEm: Date; identities: Identity[]; proofs: Proof[] }

function IdentityReview({ doc }: { doc: Identity }) {
  const [read, setRead] = React.useState('')
  return <div className="grid gap-2 rounded-lg border p-3">
    <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{doc.tipo.replaceAll('_', ' ')} · {doc.numero}</span><StatusBadge status={doc.status}/></div>
    <div className="flex gap-3 text-sm text-primary">
      <a href={`/api/admin/kyc/${doc.id}/front`} target="_blank" rel="noopener noreferrer">Ver frente</a>
      {doc.tipo === 'BILHETE_IDENTIDADE' && <a href={`/api/admin/kyc/${doc.id}/back`} target="_blank" rel="noopener noreferrer">Ver verso</a>}
    </div>
    {doc.status === 'PENDENTE' && <>
      <Label htmlFor={`read-${doc.id}`}>Número lido na imagem</Label>
      <Input id={`read-${doc.id}`} value={read} onChange={(e) => setRead(e.target.value)}/>
      <div className="flex flex-wrap gap-2">
        <ActionButton size="sm" disabled={!read.trim()} action={() => verifyDocumentNumber({ id: doc.id, numeroLido: read })}>Conferir número</ActionButton>
        <ActionButton size="sm" variant="outline" action={() => reviewDocument({ id: doc.id, status: 'VALIDADO' })}>Validar</ActionButton>
        <ActionButton size="sm" variant="outline" action={() => reviewDocument({ id: doc.id, status: 'REJEITADO' })}>Rejeitar</ActionButton>
      </div>
    </>}
  </div>
}

function RequestCard({ row }: { row: Row }) {
  const router = useRouter()
  const [bi, setBi] = React.useState(row.identities.find((doc) => doc.tipo === 'BILHETE_IDENTIDADE' || doc.tipo === 'PASSAPORTE')?.numero ?? '')
  const [holder, setHolder] = React.useState<{ name: string; sobrenome: string; email: string; banco: string } | null>(null)
  const [number, setNumber] = React.useState('')
  const [iban, setIban] = React.useState('')
  const [express, setExpress] = React.useState('')
  const [pending, setPending] = React.useState(false)
  async function lookup() {
    setPending(true)
    try {
      const result = await prepareSimulatedBankAccount({ pedidoId: row.id, bi })
      if (result.ok) { setHolder(result.holder); setNumber(result.nba); setIban(result.iban) } else { setHolder(null); sweetAlert.error(result.error) }
    } catch { sweetAlert.error('Não foi possível consultar o titular.') } finally { setPending(false) }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await completeBankRequest({ pedidoId: row.id, bi, numeroConta: number, iban, express })
      if (result.ok) { sweetAlert.success(result.message); router.refresh() } else sweetAlert.error(result.error)
    } catch { sweetAlert.error('Não foi possível registar a conta.') } finally { setPending(false) }
  }
  return <li className="rounded-xl border bg-card p-5"><div className="flex justify-between gap-2"><h2 className="font-semibold">{row.name} {row.sobrenome} · {row.banco}</h2><StatusBadge status={row.estado}/></div>
    <div className="mt-4 grid gap-3">
      <h3 className="font-medium">Documentos do titular</h3>
      {row.identities.map((doc) => <IdentityReview key={doc.id} doc={doc}/>)}
      {row.proofs.map((doc) => <div key={doc.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
        <span className="font-medium">{doc.tipo.replaceAll('_', ' ')}</span><StatusBadge status={doc.status}/>
        <a className="text-sm text-primary underline" href={`/api/admin/comprovativos/${doc.id}`} target="_blank" rel="noopener noreferrer">Abrir ficheiro</a>
        {doc.status === 'PENDENTE' && <>
          <ActionButton size="sm" action={() => reviewIncomeDocument({ id: doc.id, status: 'VALIDADO' })}>Validar</ActionButton>
          <ActionButton size="sm" variant="outline" action={() => reviewIncomeDocument({ id: doc.id, status: 'REJEITADO' })}>Rejeitar</ActionButton>
        </>}
      </div>)}
      {row.identities.length === 0 && row.proofs.length === 0 && <p className="text-sm text-muted-foreground">Sem documentos associados.</p>}
    </div>
    {row.estado === 'PENDENTE' && <div className="mt-4 grid gap-3">
      <Label htmlFor={`bi-${row.id}`}>Número do BI</Label><div className="flex gap-2"><Input id={`bi-${row.id}`} value={bi} disabled={pending} onChange={(e) => { setBi(e.target.value); setHolder(null); setNumber(''); setIban(''); setExpress('') }} onBlur={() => { if (!pending && !holder && bi.trim().length >= 5) void lookup() }}/><Button disabled={pending || bi.trim().length < 5} onClick={() => void lookup()}>Consultar titular</Button></div>
      {holder && <form onSubmit={submit} className="grid gap-3"><p className="rounded-lg bg-muted p-3 text-sm">{holder.name} {holder.sobrenome} · {holder.email} · {holder.banco}</p>
        <p className="text-sm text-muted-foreground">Conta fictícia para simulação. O NBA e o IBAN são gerados automaticamente.</p>
        <Label htmlFor={`number-${row.id}`}>NBA simulado</Label><Input id={`number-${row.id}`} readOnly value={number}/>
        <Label htmlFor={`iban-${row.id}`}>IBAN simulado</Label><Input id={`iban-${row.id}`} readOnly value={iban}/>
        <Label htmlFor={`express-${row.id}`}>Multicaixa Express (opcional)</Label><Input id={`express-${row.id}`} value={express} onChange={(e) => setExpress(e.target.value)}/>
        <Button type="submit" disabled={pending}>Registar conta e notificar</Button>
      </form>}
    </div>}
  </li>
}

export function BankRequests({ rows }: { rows: Row[] }) {
  return rows.length ? <ul className="grid gap-4">{rows.map((row) => <RequestCard key={row.id} row={row}/>)}</ul> : <p className="rounded-xl border p-5 text-sm text-muted-foreground">Ainda não existem pedidos de contas.</p>
}
