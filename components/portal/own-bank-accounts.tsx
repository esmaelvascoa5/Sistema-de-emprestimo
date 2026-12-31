'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LandmarkIcon, PlusIcon } from 'lucide-react'
import { requestBankAccount } from '@/app/actions/bank-requests'
import { sweetAlert } from '@/components/sweet-alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { StatusBadge } from '@/components/status-badge'

type Bank = { id: number; nome: string }
type Account = { id: number; numeroConta: string; iban: string | null; express: string | null; tipo: string; status: string; banco: string; simulada: boolean }

export function OwnBankAccounts({ accounts, banks, requests }: { accounts: Account[]; banks: Bank[]; requests: { id: number; banco: string; estado: string }[] }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [bankId, setBankId] = React.useState('')
  const [pending, setPending] = React.useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await requestBankAccount({ bancoId: Number(bankId) })
      if (result.ok) { setOpen(false); setBankId(''); sweetAlert.success(result.message); router.refresh() } else sweetAlert.error(result.error)
    } catch { sweetAlert.error('Não foi possível enviar o pedido.') } finally { setPending(false) }
  }
  return <section className="mb-6 rounded-xl border bg-card">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
      <div><h2 className="flex items-center gap-2 font-semibold"><LandmarkIcon className="size-4 text-primary"/>As minhas contas bancárias</h2><p className="mt-1 text-xs text-muted-foreground">Solicite uma conta à administração.</p></div>
      <Button size="sm" onClick={() => setOpen(true)} disabled={!banks.length}><PlusIcon className="size-4"/>Solicitar conta</Button>
    </div>
    {accounts.length ? <ul className="divide-y">{accounts.map((account) => <li key={account.id} className="flex flex-wrap justify-between gap-3 p-5">
      <div><p className="font-medium">{account.banco}</p><p className="text-xs text-muted-foreground">Conta {account.numeroConta}{account.iban && ` · IBAN ${account.iban}`}{account.express && ` · Express ${account.express}`}</p>{account.simulada && <p className="text-xs text-muted-foreground">Registo interno antigo</p>}</div><StatusBadge status={account.status}/>
    </li>)}</ul> : <p className="p-5 text-sm text-muted-foreground">Ainda não tem contas registadas.</p>}
    {requests.length > 0 && <div className="border-t p-5"><h3 className="mb-2 text-sm font-semibold">Pedidos de conta</h3><ul className="space-y-2">{requests.map((request) => <li key={request.id} className="flex items-center justify-between text-sm">{request.banco}<StatusBadge status={request.estado}/></li>)}</ul></div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Solicitar conta bancária</DialogTitle><DialogDescription>A administração receberá o pedido e notificará quando a conta for registada.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="grid gap-4"><div className="grid gap-1.5"><Label htmlFor="request-bank">Banco</Label><SelectNative id="request-bank" required value={bankId} onChange={(e) => setBankId(e.target.value)}><option value="">Selecione o banco</option>{banks.map((bank) => <option key={bank.id} value={bank.id}>{bank.nome}</option>)}</SelectNative></div>
        <DialogFooter><Button type="submit" disabled={pending || !bankId}>Enviar pedido</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </section>
}
