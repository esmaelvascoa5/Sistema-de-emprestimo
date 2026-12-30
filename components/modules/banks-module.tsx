'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Building2Icon, LandmarkIcon, PencilIcon, PlusIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { DataTable, type Column } from '@/components/data-table'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { SelectNative } from '@/components/select-native'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { createAccount, createBank, toggleAccountStatus, toggleBankStatus, updateBank } from '@/app/actions/banks'
import { formatKzCompact, fullName } from '@/lib/format'
import { statusMeta } from '@/lib/status'

export type BancoRow = {
  id: number
  nome: string
  sigla: string | null
  status: string
  contas: number
  contratos: number
  volume: number
  ofertas: number
}

export type ContaRow = {
  id: number
  numero_conta: string
  iban: string | null
  express: string | null
  tipo: string
  status: string
  banco_id: number
  banco_nome: string
  banco_sigla: string | null
  usuario_id: string
  titular: string
  email: string
}

export type BankUserOption = { id: string; name: string; sobrenome: string; email: string }

export function BanksModule({
  bancos,
  contas,
  users,
}: {
  bancos: BancoRow[]
  contas: ContaRow[]
  users: BankUserOption[]
}) {
  const [bankDialog, setBankDialog] = React.useState<{ open: boolean; editing: BancoRow | null }>({
    open: false,
    editing: null,
  })
  const [accountOpen, setAccountOpen] = React.useState(false)
  const [accountEditing, setAccountEditing] = React.useState<ContaRow | null>(null)

  const columns: Column<ContaRow>[] = [
    {
      key: 'conta',
      header: 'Conta',
      sortValue: (r) => r.numero_conta,
      render: (r) => (
        <div>
          <p className="font-mono text-[13px] font-medium">{r.numero_conta}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{r.iban ?? 'Sem IBAN'}</p>
        </div>
      ),
    },
    {
      key: 'titular',
      header: 'Titular',
      sortValue: (r) => r.titular,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{r.titular}</p>
          <p className="truncate text-xs text-muted-foreground">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'banco',
      header: 'Banco',
      sortValue: (r) => r.banco_nome,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{r.banco_sigla ?? r.banco_nome}</p>
          <p className="truncate text-xs text-muted-foreground">{r.banco_nome}</p>
        </div>
      ),
    },
    {
      key: 'tipo',
      header: 'Tipo',
      sortValue: (r) => r.tipo,
      render: (r) => <StatusBadge status={r.tipo} dot={false} />,
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'acoes',
      header: '',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-1.5">
        <Button size="xs" variant="outline" onClick={() => { setAccountEditing(r); setAccountOpen(true) }}><PencilIcon className="size-3.5" />Editar</Button>
        <ActionButton
          size="xs"
          variant="outline"
          action={() => toggleAccountStatus({ id: r.id })}
          confirm={{
            title: r.status === 'ATIVA' ? 'Suspender conta?' : 'Reativar conta?',
            description:
              r.status === 'ATIVA'
                ? 'A conta deixa de poder ser usada para desembolsos e reembolsos.'
                : 'A conta volta a ficar ativa para operações.',
            confirmLabel: r.status === 'ATIVA' ? 'Suspender' : 'Reativar',
          }}
        >
          {r.status === 'ATIVA' ? 'Suspender' : 'Reativar'}
        </ActionButton>
        </div>
      ),
    },
  ]

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <LandmarkIcon className="size-4 text-primary" />
              Bancos parceiros
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Instituições financeiras que apresentam ofertas de crédito na plataforma.
            </p>
          </div>
          <Button size="sm" onClick={() => setBankDialog({ open: true, editing: null })}>
            <PlusIcon className="size-4" />
            Novo banco
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                <th className="px-5 py-2.5 font-medium">Banco</th>
                <th className="px-3 py-2.5 font-medium">Estado</th>
                <th className="px-3 py-2.5 text-right font-medium">Contas</th>
                <th className="px-3 py-2.5 text-right font-medium">Ofertas</th>
                <th className="px-3 py-2.5 text-right font-medium">Contratos</th>
                <th className="px-3 py-2.5 text-right font-medium">Volume</th>
                <th className="px-5 py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody>
              {bancos.map((b) => (
                <tr key={b.id} className="border-b border-border/60 last:border-b-0 hover:bg-muted/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted font-display text-[11px] font-semibold text-muted-foreground">
                        {b.sigla ?? <Building2Icon className="size-4" />}
                      </span>
                      <span className="text-sm font-medium">{b.nome}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{b.contas}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{b.ofertas}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{b.contratos}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">
                    {b.volume > 0 ? formatKzCompact(b.volume) : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Editar ${b.nome}`}
                        onClick={() => setBankDialog({ open: true, editing: b })}
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                      <ActionButton
                        size="xs"
                        variant="outline"
                        action={() => toggleBankStatus({ id: b.id })}
                        confirm={{
                          title: b.status === 'ATIVO' ? 'Desativar banco?' : 'Reativar banco?',
                          description:
                            b.status === 'ATIVO'
                              ? 'O banco deixa de poder apresentar novas ofertas de crédito.'
                              : 'O banco volta a poder apresentar ofertas de crédito.',
                          confirmLabel: b.status === 'ATIVO' ? 'Desativar' : 'Reativar',
                        }}
                      >
                        {b.status === 'ATIVO' ? 'Desativar' : 'Ativar'}
                      </ActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3">
          <h2 className="font-display text-base font-semibold">Contas bancárias</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Contas associadas aos utilizadores para desembolso e cobrança de reembolsos.
          </p>
        </div>
        <DataTable
          rows={contas}
          columns={columns}
          getRowId={(r) => r.id}
          searchKeys={['numero_conta', 'iban', 'titular', 'email', 'banco_nome']}
          searchPlaceholder="Conta, IBAN, titular ou banco…"
          filters={[
            {
              key: 'status',
              label: 'Estado',
              options: [
                { value: 'ATIVA', label: 'Ativa' },
                { value: 'SUSPENSA', label: 'Suspensa' },
              ],
              match: (r, v) => r.status === v,
            },
            {
              key: 'tipo',
              label: 'Tipo',
              options: ['CORRENTE', 'POUPANCA', 'SALARIO'].map((t) => ({ value: t, label: statusMeta(t).label })),
              match: (r, v) => r.tipo === v,
            },
          ]}
          pageSize={10}
          toolbarEnd={
            <Button size="sm" onClick={() => { setAccountEditing(null); setAccountOpen(true) }}>
              <PlusIcon className="size-4" />
              Nova conta
            </Button>
          }
          emptyTitle="Sem contas bancárias"
          emptyDescription="Associe uma conta a um utilizador para começar."
        />
      </section>

      <BankDialog
        open={bankDialog.open}
        editing={bankDialog.editing}
        onOpenChange={(open) => setBankDialog((s) => ({ ...s, open }))}
      />
      <AccountDialog open={accountOpen} onOpenChange={(open) => { setAccountOpen(open); if (!open) setAccountEditing(null) }} users={users} bancos={bancos} editing={accountEditing} />
    </>
  )
}

function BankDialog({
  open,
  editing,
  onOpenChange,
}: {
  open: boolean
  editing: BancoRow | null
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [nome, setNome] = React.useState('')
  const [sigla, setSigla] = React.useState('')

  React.useEffect(() => {
    setNome(editing?.nome ?? '')
    setSigla(editing?.sigla ?? '')
  }, [editing, open])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const res = editing ? await updateBank({ id: editing.id, nome, sigla }) : await createBank({ nome, sigla })
    setPending(false)
    if (res.ok) {
      toast.success(res.message ?? 'Guardado.')
      onOpenChange(false)
      router.refresh()
    } else {
      toast.error(res.error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar banco' : 'Novo banco'}</DialogTitle>
          <DialogDescription>Identifique a instituição financeira parceira.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-nome">Nome do banco</Label>
            <Input id="b-nome" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={3} className="h-9 bg-background" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-sigla">Sigla</Label>
            <Input
              id="b-sigla"
              value={sigla}
              onChange={(e) => setSigla(e.target.value.toUpperCase())}
              required
              minLength={2}
              maxLength={10}
              placeholder="Ex.: BAI"
              className="h-9 bg-background font-mono uppercase"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {editing ? 'Guardar alterações' : 'Registar banco'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AccountDialog({
  open,
  onOpenChange,
  users,
  bancos,
  editing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  users: BankUserOption[]
  bancos: BancoRow[]
  editing: ContaRow | null
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [form, setForm] = React.useState({
    usuarioId: '',
    bancoId: '',
    numeroConta: '',
    iban: '',
    express: '',
    tipo: 'CORRENTE',
  })

  React.useEffect(() => {
    setForm(editing ? {
      usuarioId: editing.usuario_id,
      bancoId: String(editing.banco_id),
      numeroConta: editing.numero_conta,
      iban: editing.iban ?? '',
      express: editing?.express ?? '',
      tipo: editing.tipo,
    } : { usuarioId: '', bancoId: '', numeroConta: '', iban: '', express: '', tipo: 'CORRENTE' })
  }, [editing, open])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const res = await createAccount({ ...(editing ? { id: editing.id } : { usuarioId: form.usuarioId }), bancoId: Number(form.bancoId), numeroConta: form.numeroConta, iban: form.iban, express: form.express, tipo: form.tipo as 'CORRENTE' | 'POUPANCA' | 'SALARIO' })
    setPending(false)
    if (res.ok) {
      toast.success(res.message ?? 'Conta registada.')
      setForm({ usuarioId: '', bancoId: '', numeroConta: '', iban: '', express: '', tipo: 'CORRENTE' })
      onOpenChange(false)
      router.refresh()
    } else {
      toast.error(res.error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova conta bancária</DialogTitle>
          <DialogDescription>Associe uma conta a um utilizador e a um banco parceiro.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          {!editing && <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-user">Titular</Label>
            <SelectNative id="c-user" value={form.usuarioId} onChange={(e) => setForm((f) => ({ ...f, usuarioId: e.target.value }))} required>
              <option value="">Selecionar utilizador…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {fullName(u)} · {u.email}
                </option>
              ))}
            </SelectNative>
          </div>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="c-banco">Banco</Label>
              <SelectNative id="c-banco" value={form.bancoId} onChange={(e) => setForm((f) => ({ ...f, bancoId: e.target.value }))} required>
                <option value="">Selecionar banco…</option>
                {bancos.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.sigla ? `${b.sigla} · ` : ''}
                    {b.nome}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="c-tipo">Tipo</Label>
              <SelectNative id="c-tipo" value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))}>
                {['CORRENTE', 'POUPANCA', 'SALARIO'].map((t) => (
                  <option key={t} value={t}>
                    {statusMeta(t).label}
                  </option>
                ))}
              </SelectNative>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-numero">Número de conta</Label>
            <Input id="c-numero" value={form.numeroConta} onChange={(e) => setForm((f) => ({ ...f, numeroConta: e.target.value }))} required minLength={4} className="h-9 bg-background font-mono" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-iban">IBAN (opcional)</Label>
            <Input id="c-iban" value={form.iban} onChange={(e) => setForm((f) => ({ ...f, iban: e.target.value }))} placeholder="AO06 …" className="h-9 bg-background font-mono" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-express">Número Multicaixa Express (opcional)</Label>
            <Input id="c-express" type="tel" value={form.express} onChange={(e) => setForm((f) => ({ ...f, express: e.target.value }))} placeholder="+244 9XX XXX XXX" className="h-9 bg-background font-mono" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              Registar conta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
