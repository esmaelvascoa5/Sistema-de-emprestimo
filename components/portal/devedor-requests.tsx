'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarClockIcon, FileTextIcon, HandshakeIcon, Loader2Icon, PlusIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { ActionButton } from '@/components/action-button'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { Textarea } from '@/components/ui/textarea'
import { cancelOwnLoanRequest, createLoanRequest } from '@/app/actions/devedor'
import { formatDate, formatKz, formatPercent } from '@/lib/format'
import { estimateSimpleLoan } from '@/lib/loan-calculator'
import type { PedidoPortal } from '@/lib/queries/portal'

const EMPTY_FORM = {
  valorSolicitado: '',
  taxaJuros: '5',
  quantidadeParcelas: '3',
  temParcelas: true,
  dataLimite: '',
  finalidade: '',
  descricao: '',
}

function todayInLuanda() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function DevedorRequests({ rows }: { rows: PedidoPortal[] }) {
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button size="sm" onClick={() => setOpen(true)}>
          <PlusIcon className="size-4" />
          Novo pedido
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Ainda não tem pedidos"
          description="Submeta o seu primeiro pedido de empréstimo e receba propostas de credores registados."
          action={
            <Button size="sm" onClick={() => setOpen(true)}>
              <PlusIcon className="size-4" />
              Submeter pedido
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((p) => {
            const emAberto = p.status === 'PENDENTE' || p.status === 'EM_ANALISE'
            return (
              <li key={p.id} className="rounded-xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold">{p.finalidade}</h2>
                      <StatusBadge status={p.status} />
                      {p.numero_contrato && <StatusBadge label={`Contrato ${p.numero_contrato}`} tone="ok" />}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      N.º {String(p.id).padStart(4, '0')} · submetido a {formatDate(p.data_solicitada)}
                      {p.data_limite ? ` · prazo até ${formatDate(p.data_limite)}` : ''}
                    </p>
                  </div>
                  {emAberto && (
                    <ActionButton
                      size="sm"
                      variant="outline"
                      action={() => cancelOwnLoanRequest({ id: p.id })}
                      confirm={{
                        title: 'Cancelar este pedido?',
                        description:
                          'O pedido sai da lista de oportunidades e as propostas pendentes são recusadas automaticamente.',
                        confirmLabel: 'Cancelar pedido',
                      }}
                    >
                      Cancelar pedido
                    </ActionButton>
                  )}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Montante</dt>
                    <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(p.valor_solicitado)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Taxa mensal</dt>
                    <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatPercent(p.taxa_juros, 2)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Prestações</dt>
                    <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{p.tem_parcelas ? `${p.quantidade_parcelas} prestações` : 'Pagamento único'}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Propostas</dt>
                    <dd className="mt-1 flex items-center gap-2 text-sm">
                      <HandshakeIcon className="size-3.5 text-muted-foreground" />
                      <span className="font-mono tabular-nums">{p.propostas}</span>
                      {p.propostas_pendentes > 0 && (
                        <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                          {p.propostas_pendentes} por responder
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                {p.descricao && <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{p.descricao}</p>}

                {p.propostas_pendentes > 0 && (
                  <div className="mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      nativeButton={false}
                      render={<Link href="/devedor/propostas" />}
                    >
                      <HandshakeIcon className="size-4" />
                      Ver propostas
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <NewRequestDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

function NewRequestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [form, setForm] = React.useState(EMPTY_FORM)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const valor = Number(form.valorSolicitado) || 0
  const taxa = Number(form.taxaJuros) || 0
  const n = form.temParcelas ? Math.min(3, Math.max(1, Number(form.quantidadeParcelas) || 1)) : 1
  const { total: totalEstimado, installment: parcelaEstimada } = estimateSimpleLoan(valor, taxa, n)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const result = await createLoanRequest({
      valorSolicitado: Number(form.valorSolicitado),
      taxaJuros: Number(form.taxaJuros),
      quantidadeParcelas: Number(form.quantidadeParcelas),
      temParcelas: form.temParcelas,
      dataLimite: form.dataLimite,
      finalidade: form.finalidade,
      descricao: form.descricao,
    })
    setPending(false)
    if (result.ok) {
      toast.success(result.message ?? 'Pedido submetido.')
      setForm(EMPTY_FORM)
      onOpenChange(false)
      router.refresh()
    } else {
      toast.error(result.error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo pedido de empréstimo</DialogTitle>
          <DialogDescription>
            Descreva o que precisa. O pedido fica visível para credores registados, que podem apresentar propostas.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="req-finalidade">Finalidade</Label>
            <Input
              id="req-finalidade"
              value={form.finalidade}
              onChange={(e) => set('finalidade', e.target.value)}
              placeholder="Ex.: Compra de mercadoria para revenda"
              required
              maxLength={120}
              className="h-9 bg-background"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="req-has-installments">Forma de reembolso</Label>
            <SelectNative id="req-has-installments" value={form.temParcelas ? 'parcelas' : 'unico'} onChange={(e) => set('temParcelas', e.target.value === 'parcelas')}>
              <option value="parcelas">Com prestações</option>
              <option value="unico">Pagamento único</option>
            </SelectNative>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-valor">Montante (Kz)</Label>
              <Input
                id="req-valor"
                type="number"
                inputMode="numeric"
                min={1000}
                step={100}
                value={form.valorSolicitado}
                onChange={(e) => set('valorSolicitado', e.target.value)}
                placeholder="500000"
                required
                className="h-9 bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-taxa">Taxa mensal (%)</Label>
              <Input
                id="req-taxa"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step={0.1}
                value={form.taxaJuros}
                onChange={(e) => set('taxaJuros', e.target.value)}
                required
                className="h-9 bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-parcelas">Prestações</Label>
              <Input
                id="req-parcelas"
                type="number"
                inputMode="numeric"
                min={1}
                max={3}
                disabled={!form.temParcelas}
                value={form.quantidadeParcelas}
                onChange={(e) => set('quantidadeParcelas', e.target.value)}
                required
                className="h-9 bg-background"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="req-prazo">Prazo para receber propostas (opcional)</Label>
            <Input
              id="req-prazo"
              type="date"
              value={form.dataLimite}
              onChange={(e) => set('dataLimite', e.target.value)}
              min={todayInLuanda()}
              className="h-9 bg-background"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="req-desc">Descrição (opcional)</Label>
            <Textarea
              id="req-desc"
              value={form.descricao}
              onChange={(e) => set('descricao', e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Detalhe a utilização do valor ou garantias que oferece…"
              className="bg-background"
            />
          </div>

          {valor > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <CalendarClockIcon className="mt-0.5 size-3.5 shrink-0" />
              <p>
                Total estimado a juro simples:{' '}
                <span className="font-mono font-medium text-foreground">{formatKz(totalEstimado)}</span> em {n}{' '}
                {n === 1 ? 'prestação' : 'prestações'} de{' '}
                <span className="font-mono font-medium text-foreground">{formatKz(parcelaEstimada)}</span>. As condições
                finais são as da proposta que aceitar.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2Icon className="size-4 animate-spin" /> : <FileTextIcon className="size-4" />}
              Submeter pedido
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
