'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LandmarkIcon, PlusIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { createOwnBankAccount } from '@/app/actions/banks'
import { statusMeta } from '@/lib/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { StatusBadge } from '@/components/status-badge'

type Bank = { id: number; nome: string }
type Account = {
  id: number
  numeroConta: string
  iban: string | null
  express: string | null
  tipo: string
  status: string
  banco: string
}

export function OwnBankAccounts({ accounts, banks }: { accounts: Account[]; banks: Bank[] }) {
  const [open, setOpen] = React.useState(false)

  return (
    <section className="mb-6 rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <LandmarkIcon className="size-4 text-primary" /> As minhas contas bancárias
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">Registe uma conta para receber ou confirmar transferências.</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} disabled={banks.length === 0}>
          <PlusIcon className="size-4" /> Adicionar conta
        </Button>
      </div>

      {accounts.length ? (
        <ul className="divide-y divide-border">
          {accounts.map((account) => (
            <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="text-sm font-medium">{account.banco}</p>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  Conta {account.numeroConta}{account.iban ? ` · IBAN ${account.iban}` : ''}{account.express ? ` · Express ${account.express}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={account.tipo} dot={false} />
                <StatusBadge status={account.status} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-muted-foreground">
          {banks.length ? 'Ainda não registou uma conta bancária.' : 'Não existem bancos ativos para registar uma conta.'}
        </p>
      )}

      <CreateOwnAccountDialog open={open} onOpenChange={setOpen} banks={banks} />
    </section>
  )
}

function CreateOwnAccountDialog({ open, onOpenChange, banks }: { open: boolean; onOpenChange: (open: boolean) => void; banks: Bank[] }) {
  const router = useRouter()
  const [bankId, setBankId] = React.useState('')
  const [numeroConta, setNumeroConta] = React.useState('')
  const [iban, setIban] = React.useState('')
  const [express, setExpress] = React.useState('')
  const [tipo, setTipo] = React.useState<'CORRENTE' | 'POUPANCA' | 'SALARIO'>('CORRENTE')
  const [pending, setPending] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setBankId(banks[0] ? String(banks[0].id) : '')
      setNumeroConta('')
      setIban('')
      setExpress('')
      setTipo('CORRENTE')
    }
  }, [open, banks])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    try {
      const result = await createOwnBankAccount({ bancoId: Number(bankId), numeroConta, iban, express, tipo })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(result.message ?? 'Conta registada.')
      onOpenChange(false)
      router.refresh()
    } catch {
      toast.error('Não foi possível registar a conta bancária.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar conta bancária</DialogTitle>
          <DialogDescription>A conta fica associada ao seu utilizador autenticado.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="own-bank">Banco</Label>
            <SelectNative id="own-bank" value={bankId} onChange={(event) => setBankId(event.target.value)} required>
              {banks.map((bank) => <option key={bank.id} value={String(bank.id)}>{bank.nome}</option>)}
            </SelectNative>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="own-account-number">Número da conta</Label>
            <Input id="own-account-number" value={numeroConta} onChange={(event) => setNumeroConta(event.target.value)} minLength={4} maxLength={40} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="own-iban">IBAN (opcional)</Label>
            <Input id="own-iban" value={iban} onChange={(event) => setIban(event.target.value.toUpperCase())} maxLength={40} autoComplete="off" className="font-mono uppercase" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="own-express">Número associado ao Multicaixa Express (opcional)</Label>
            <Input id="own-express" type="tel" inputMode="tel" value={express} onChange={(event) => setExpress(event.target.value)} maxLength={40} placeholder="+244 9XX XXX XXX" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="own-account-type">Tipo de conta</Label>
            <SelectNative id="own-account-type" value={tipo} onChange={(event) => setTipo(event.target.value as typeof tipo)}>
              {(['CORRENTE', 'POUPANCA', 'SALARIO'] as const).map((value) => (
                <option key={value} value={value}>{statusMeta(value).label}</option>
              ))}
            </SelectNative>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancelar</Button>
            <Button type="submit" disabled={pending || !banks.length}>{pending ? 'A registar…' : 'Registar conta'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
