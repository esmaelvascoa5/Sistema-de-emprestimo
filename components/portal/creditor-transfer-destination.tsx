'use client'

import * as React from 'react'
import { getBorrowerTransferAccounts, verifyBorrowerTransferIban } from '@/app/actions/creditor-destinations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Account = { id: number; iban: string; banco: string; titular: string; simulada: boolean }

export function CreditorTransferDestination({ contratoId }: { contratoId: number }) {
  const [open, setOpen] = React.useState(false)
  const [accounts, setAccounts] = React.useState<Account[]>([])
  const [iban, setIban] = React.useState('')
  const [verified, setVerified] = React.useState<Account | null>(null)
  const [pending, setPending] = React.useState(false)
  const [message, setMessage] = React.useState('')

  async function load() {
    setOpen(true)
    setPending(true)
    setMessage('')
    try {
      const result = await getBorrowerTransferAccounts({ contratoId })
      if (!result.ok) { setMessage(result.error); return }
      setAccounts(result.accounts)
      if (!result.accounts.length) setMessage('O devedor ainda não tem uma conta ativa com IBAN neste sistema.')
    } catch { setMessage('Não foi possível carregar as contas do devedor.') } finally { setPending(false) }
  }

  async function verify() {
    setPending(true)
    setVerified(null)
    setMessage('')
    try {
      const result = await verifyBorrowerTransferIban({ contratoId, iban })
      if (result.ok) setVerified(result.account)
      else setMessage(result.error)
    } catch { setMessage('Não foi possível verificar o IBAN. Tente novamente.') } finally { setPending(false) }
  }

  if (!open) return <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => void load()}>Validar destino da transferência</Button>
  return <section className="mt-4 grid gap-3 rounded-lg border bg-muted/30 p-4">
    <h3 className="text-sm font-semibold">Destino da transferência</h3>
    {accounts.length > 0 && <label className="grid gap-1 text-sm">Conta registada do devedor
      <select className="rounded-md border bg-background p-2" value="" disabled={pending} onChange={(event) => {
        const account = accounts.find((row) => row.id === Number(event.target.value))
        if (account) { setIban(account.iban); setVerified(null); setMessage('') }
      }}>
        <option value="">Selecionar conta</option>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.banco} · {account.iban}{account.simulada ? ' · Interna fictícia' : ''}</option>)}
      </select>
    </label>}
    <Label htmlFor={`transfer-iban-${contratoId}`}>IBAN do devedor</Label>
    <div className="flex gap-2">
      <Input id={`transfer-iban-${contratoId}`} value={iban} maxLength={40} onChange={(e) => { setIban(e.target.value.toUpperCase()); setVerified(null); setMessage('') }} />
      <Button type="button" disabled={pending || !iban.trim()} onClick={() => void verify()}>Verificar</Button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {verified && <div role="status" className="rounded-md border p-3 text-sm">
      <p className="font-medium">Conta registada validada</p>
      <p>{verified.titular} · {verified.banco}</p>
      <p>{verified.iban}</p>
      {verified.simulada && <p className="mt-1 text-muted-foreground">Conta fictícia para uso interno. Não permite transferência bancária real.</p>}
    </div>}
    <p className="text-xs text-muted-foreground">A verificação compara o IBAN com o registo do devedor no sistema. Não confirma a existência da conta num banco.</p>
    <Button type="button" variant="ghost" size="sm" onClick={() => { setOpen(false); setVerified(null); setIban('') }}>Fechar</Button>
  </section>
}
