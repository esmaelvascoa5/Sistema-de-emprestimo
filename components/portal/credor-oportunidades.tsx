'use client'

import * as React from 'react'
import { installmentDates } from '@/lib/installment-schedule'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRightIcon, HandshakeIcon, Loader2Icon, MapPinIcon, SendIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { Textarea } from '@/components/ui/textarea'
import { createProposal } from '@/app/actions/credor'
import { formatDate, formatKz, formatPercent, fullName } from '@/lib/format'
import type { Oportunidade } from '@/lib/queries/portal'

const PERIODICIDADES = [
  { value: 'MENSAL', label: 'Mensal' },
  { value: 'QUINZENAL', label: 'Quinzenal' },
  { value: 'SEMANAL', label: 'Semanal' },
] as const

function todayInLuanda() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Luanda',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function CredorOportunidades({ rows }: { rows: Oportunidade[] }) {
  const [selected, setSelected] = React.useState<Oportunidade | null>(null)

  if (rows.length === 0) {
    return (
      <EmptyState
        title="Sem pedidos em aberto"
        description="De momento não existem pedidos de empréstimo a aguardar propostas. Novos pedidos aparecem aqui automaticamente."
      />
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-4">
        {rows.map((p) => {
          const ativa = p.minha_proposta_status === 'PENDENTE' || p.minha_proposta_status === 'ACEITE'
          return (
            <li key={p.id} className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-semibold">{p.finalidade}</h2>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{fullName(p)}</span>
                    {p.municipio && (
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="size-3" />
                        {p.municipio}
                        {p.provincia ? ` · ${p.provincia}` : ''}
                      </span>
                    )}
                    <span className="font-mono">
                      N.º {String(p.id).padStart(4, '0')} · {formatDate(p.data_solicitada)}
                    </span>
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-sm font-semibold tabular-nums">{formatKz(p.valor_solicitado)}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.tem_parcelas ? `${p.quantidade_parcelas} prestações` : 'Pagamento único'} · taxa pedida {formatPercent(p.taxa_juros, 2)}/mês
                  </p>
                </div>
              </div>

              {p.descricao && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.descricao}</p>}

              {p.rendimento_mensal != null && p.despesas_mensais != null && (
                <AffordabilitySummary pedido={p} />
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <HandshakeIcon className="size-3.5" />
                  {p.propostas_pendentes} {p.propostas_pendentes === 1 ? 'proposta pendente' : 'propostas pendentes'}
                  {p.data_limite ? ` · prazo até ${formatDate(p.data_limite)}` : ''}
                </p>
                {ativa ? (
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/credor/propostas" />}
                  >
                    A sua proposta: {p.minha_proposta_status === 'ACEITE' ? 'aceite' : 'pendente'}
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setSelected(p)}>
                    <SendIcon className="size-3.5" />
                    {p.minha_proposta_status ? 'Apresentar nova proposta' : 'Apresentar proposta'}
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {selected && (
        <ProposalDialog key={selected.id} pedido={selected} onClose={() => setSelected(null)} />
      )}
    </>
  )
}

function AffordabilitySummary({ pedido }: { pedido: Oportunidade }) {
  const net = Math.max(0, (pedido.rendimento_mensal ?? 0) - (pedido.despesas_mensais ?? 0))
  const count = pedido.tem_parcelas ? pedido.quantidade_parcelas : 1
  const total = pedido.valor_solicitado * (1 + (pedido.taxa_juros / 100) * count)
  const installment = total / Math.max(1, count)
  const ratio = net > 0 ? installment / net : Infinity
  const label = ratio <= 0.3 ? 'Dentro da referência indicativa' : ratio <= 0.4 ? 'Rever com cuidado' : 'Prestação elevada face à folga declarada'
  return (
    <div className="mt-3 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
      <p className="font-medium">Capacidade declarada pelo requerente</p>
      <p className="mt-1 text-muted-foreground">Rendimento {formatKz(pedido.rendimento_mensal ?? 0)} · despesas {formatKz(pedido.despesas_mensais ?? 0)} · prestação estimada {formatKz(installment)}</p>
      <p className="mt-1">{label}{Number.isFinite(ratio) ? ` (${Math.round(ratio * 100)}% da folga mensal)` : ' (folga mensal indisponível)'}</p>
      <p className="mt-1 text-muted-foreground">Estimativa de apoio, baseada em valores declarados; não é uma decisão automática de crédito.</p>
    </div>
  )
}

function ProposalDialog({ pedido, onClose }: { pedido: Oportunidade; onClose: () => void }) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [form, setForm] = React.useState({
    valorOferecido: String(pedido.valor_solicitado),
    taxaJuros: String(pedido.taxa_juros),
    quantidadeParcelas: String(pedido.quantidade_parcelas),
    temParcelas: pedido.tem_parcelas,
    periodicidade: 'MENSAL',
    dataPrimeiraPrestacao: '',
    observacao: '',
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const valor = Number(form.valorOferecido) || 0
  const taxa = Number(form.taxaJuros) || 0
  const n = form.temParcelas ? Math.min(3, Math.max(1, Number(form.quantidadeParcelas) || 1)) : 1
  const dates = installmentDates(form.dataPrimeiraPrestacao, n, form.periodicidade)
  const total = valor * (1 + (taxa / 100) * n)
  const parcela = total / n

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const result = await createProposal({
      pedidoId: pedido.id,
      valorOferecido: Number(form.valorOferecido),
      taxaJuros: Number(form.taxaJuros),
      quantidadeParcelas: Number(form.quantidadeParcelas),
      temParcelas: form.temParcelas,
      periodicidade: form.periodicidade as 'MENSAL' | 'QUINZENAL' | 'SEMANAL',
      dataPrimeiraPrestacao: form.dataPrimeiraPrestacao,
      observacao: form.observacao,
    })
    setPending(false)
    if (result.ok) {
      toast.success(result.message ?? 'Proposta enviada.')
      onClose()
      router.refresh()
    } else {
      toast.error(result.error)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Apresentar proposta</DialogTitle>
          <DialogDescription>
            Pedido de {fullName(pedido)} para <span className="font-medium text-foreground">{pedido.finalidade}</span>{' '}
            no valor de {formatKz(pedido.valor_solicitado)}. Defina as condições que pretende oferecer.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-valor">Valor a financiar (Kz)</Label>
              <Input
                id="prop-valor"
                type="number"
                inputMode="numeric"
                min={1000}
                max={1000000000}
                step="0.01"
                value={form.valorOferecido}
                onChange={(e) => set('valorOferecido', e.target.value)}
                required
                className="h-9 bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-taxa">Taxa juro (%)</Label>
              <Input
                id="prop-taxa"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="0.01"
                value={form.taxaJuros}
                onChange={(e) => set('taxaJuros', e.target.value)}
                required
                className="h-9 bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-has-installments">Forma de reembolso</Label>
              <SelectNative id="prop-has-installments" value={form.temParcelas ? 'parcelas' : 'unico'} onChange={(e) => set('temParcelas', e.target.value === 'parcelas')}>
                <option value="parcelas">Com prestações</option><option value="unico">Pagamento único</option>
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-parcelas">Prestações</Label>
              <Input
                id="prop-parcelas"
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-periodicidade">Periodicidade</Label>
              <SelectNative
                id="prop-periodicidade"
                value={form.periodicidade}
                onChange={(e) => set('periodicidade', e.target.value)}
              >
                {PERIODICIDADES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-primeira">Primeira prestação </Label>
              <Input
                id="prop-primeira"
                type="date"
                required
                min={todayInLuanda()}
                value={form.dataPrimeiraPrestacao}
                onChange={(e) => set('dataPrimeiraPrestacao', e.target.value)}
                className="h-9 bg-background"
              />
            </div>
          </div>

          {dates.length > 0 && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <p className="font-medium">Calendário das prestações</p>
              <ol className="mt-2 space-y-1 text-muted-foreground">
                {dates.map((date, index) => (
                  <li key={date}>{index + 1}.ª prestação — {date.split('-').reverse().join('/')}</li>
                ))}
              </ol>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prop-obs">Observação (opcional)</Label>
            <Textarea
              id="prop-obs"
              value={form.observacao}
              onChange={(e) => set('observacao', e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Condições adicionais, garantias exigidas ou notas para o requerente…"
              className="bg-background"
            />
          </div>

          {valor > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <HandshakeIcon className="mt-0.5 size-3.5 shrink-0" />
              <p>
                Retorno total estimado: <span className="font-mono font-medium text-foreground">{formatKz(total)}</span>{' '}
                em {n} {n === 1 ? 'prestação' : 'prestações'} de{' '}
                <span className="font-mono font-medium text-foreground">{formatKz(parcela)}</span>.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2Icon className="size-4 animate-spin" /> : <SendIcon className="size-4" />}
              Enviar proposta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
