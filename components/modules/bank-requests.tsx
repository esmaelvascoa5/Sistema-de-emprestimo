'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { completeBankRequest, completeIssuedBankRequest, lookupBankRequestHolder, prepareSimulatedBankAccount } from '@/app/actions/bank-requests'
import { ibanFromAngolanNba } from '@/lib/angolan-iban'
import { sweetAlert } from '@/components/sweet-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StatusBadge } from '@/components/status-badge'

type Row = { id: number; name: string; sobrenome: string; banco: string; estado: string; criadoEm: Date }

function RequestCard({ row }: { row: Row }) {
  const router = useRouter()
  const [bi, setBi] = React.useState('')
  const [holder, setHolder] = React.useState<{ name: string; sobrenome: string; email: string; banco: string } | null>(null)
  const [number, setNumber] = React.useState('')
  const [iban, setIban] = React.useState('')
  const [express, setExpress] = React.useState('')
  const [pending, setPending] = React.useState(false)
  const [simulated, setSimulated] = React.useState(true)
  async function lookup() {
    setPending(true)
    try {
      const result = await lookupBankRequestHolder({ pedidoId: row.id, bi })
      if (result.ok) { setHolder(result.holder) } else { setHolder(null); sweetAlert.error(result.error) }
    } catch { sweetAlert.error('Não foi possível consultar o titular.') } finally { setPending(false) }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await (simulated ? completeBankRequest : completeIssuedBankRequest)({ pedidoId: row.id, bi, numeroConta: number, iban, express })
      if (result.ok) { sweetAlert.success(result.message); router.refresh() } else sweetAlert.error(result.error)
    } catch { sweetAlert.error('Não foi possível registar a conta.') } finally { setPending(false) }
  }
  async function generate() {
    setPending(true)
    try {
      const result = await prepareSimulatedBankAccount({ pedidoId: row.id, bi })
      if (!result.ok) { sweetAlert.error(result.error); return }
      setNumber(result.nba)
      setIban(result.iban)
    } catch { sweetAlert.error('Não foi possível gerar a conta interna.') } finally { setPending(false) }
  }
  return <li className="rounded-xl border bg-card p-5"><div className="flex justify-between gap-2"><h2 className="font-semibold">{row.name} {row.sobrenome} · {row.banco}</h2><StatusBadge status={row.estado}/></div>
    {row.estado === 'PENDENTE' && <div className="mt-4 grid gap-3">
      <Label htmlFor={`bi-${row.id}`}>Número do BI</Label><div className="flex gap-2"><Input id={`bi-${row.id}`} value={bi} disabled={pending} onChange={(e) => { setBi(e.target.value); setHolder(null); setNumber(''); setIban(''); setExpress('') }} onBlur={() => { if (!pending && !holder && bi.trim().length >= 5) void lookup() }}/><Button disabled={pending || bi.trim().length < 5} onClick={() => void lookup()}>Consultar titular</Button></div>
      {holder && <form onSubmit={submit} className="grid gap-3"><p className="rounded-lg bg-muted p-3 text-sm">{holder.name} {holder.sobrenome} · {holder.email} · {holder.banco}</p>
        <p className="text-sm text-muted-foreground">{simulated ? 'A conta fict?cia fica ativa para utiliza??o interna.' : 'Introduza os dados da conta emitida pelo banco.'}</p>
        <Label htmlFor={`mode-${row.id}`}>Tipo de conta</Label>
        <select id={`mode-${row.id}`} className="rounded-md border bg-background p-2" value={simulated ? 'interno' : 'banco'} onChange={(e) => { setSimulated(e.target.value === 'interno'); setNumber(''); setIban(''); setExpress('') }}>
          <option value="interno">Conta interna fictícia</option>
          <option value="banco">Conta emitida pelo banco</option>
        </select>
        {simulated && <Button type="button" variant="outline" disabled={pending} onClick={() => void generate()}>Gerar NBA e IBAN fictícios</Button>}
        <Label htmlFor={`number-${row.id}`}>{simulated ? 'NBA fictício' : 'NBA emitido pelo banco'}</Label>
        <Input id={`number-${row.id}`} value={number} readOnly={simulated} required inputMode="numeric" maxLength={21} pattern="[0-9]{21}"
          onChange={(e) => { const value = e.target.value.replace(/\D/g, '').slice(0, 21); setNumber(value); setIban(ibanFromAngolanNba(value) ?? '') }} />
        <Label htmlFor={`iban-${row.id}`}>IBAN correspondente</Label>
        <Input id={`iban-${row.id}`} value={iban} readOnly required />
        {!simulated && <><Label htmlFor={`express-${row.id}`}>Multicaixa Express (opcional)</Label><Input id={`express-${row.id}`} value={express} onChange={(e) => setExpress(e.target.value)}/></>}
        <Button type="submit" disabled={pending}>Registar conta e notificar</Button>
      </form>}
    </div>}
  </li>
}

export function BankRequests({ rows }: { rows: Row[] }) {
  return rows.length ? <ul className="grid gap-4">{rows.map((row) => <RequestCard key={row.id} row={row}/>)}</ul> : <p className="rounded-xl border p-5 text-sm text-muted-foreground">Ainda não existem pedidos de contas.</p>
}
