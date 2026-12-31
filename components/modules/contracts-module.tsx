'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { BanknoteIcon, Loader2Icon, UsersIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { SelectNative } from '@/components/select-native'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import {
  getContractDetail,
  registarPagamento,
  updateContractStatus,
} from '@/app/actions/contracts'
import { CONTRATO_STATUS, statusMeta } from '@/lib/status'
import { formatDate, formatKz, formatKzCompact, formatPercent, fullName } from '@/lib/format'
import { cn } from '@/lib/utils'
import { saveCollectionPolicy } from '@/app/actions/collection-policy'

export type ContratoRow = {
  id: number
  numero_contrato: string
  valor_emprestimo: number
  data_contrato: string
  data_vencimento: string | null
  status: string
  banco: string | null
  banco_nome: string | null
  pedido_emprestimo_id: number
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  credor_nome: string
  credor_sobrenome: string
  taxa_juros: number
  quantidade_parcelas: number
  valor_parcela: number | null
  periodicidade: string
  metodo_pagamento: string
  multa_atraso: number
  taxa_atraso: number
  dias_tolerancia: number | null
  percentual_multa: number | null
  taxa_diaria_extensao: number | null
  extensao_semanal_acordada: number | null
  referencia_acordo: string | null
  n_parcelas: number
  pagas: number
  vencidas: number
  pago: number
  total_devido: number
  proximo_vencimento: string | null
  participantes: number
}

const TRANSICOES: Record<string, string[]> = {
  ATIVO: ['EM_ATRASO', 'CONCLUIDO', 'CANCELADO', 'INCOBRAVEL'],
  EM_ATRASO: ['ATIVO', 'CONCLUIDO', 'INCOBRAVEL'],
  CONCLUIDO: ['ATIVO'],
  CANCELADO: ['ATIVO'],
  INCOBRAVEL: ['ATIVO'],
}

function CollectionPolicyForm({ row }: { row: ContratoRow }) {
  const router = useRouter()
  const [days, setDays] = React.useState(String(row.dias_tolerancia ?? 3))
  const [percent, setPercent] = React.useState(String(row.percentual_multa ?? 0))
  const [weeklyAgreed, setWeeklyAgreed] = React.useState(Boolean(row.extensao_semanal_acordada))
  const [reference, setReference] = React.useState(row.referencia_acordo ?? '')
  const [confirmed, setConfirmed] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await saveCollectionPolicy({ contratoId: row.id, diasTolerancia: Number(days),
        percentualMulta: Number(percent), extensaoSemanalAcordada: weeklyAgreed, referenciaAcordo: reference, confirmado: confirmed })
      if (result.ok) { toast.success(result.message); setConfirmed(false); router.refresh() }
      else toast.error(result.error)
    } catch { toast.error('Não foi possível guardar as condições.') } finally { setPending(false) }
  }
  return <DetailSection title="Condições de mora">
    <form onSubmit={save} className="grid gap-3">
      <p className="text-sm text-muted-foreground">Registe apenas as condições acordadas e legalmente aplicáveis. Sem acordo registado, não é cobrada multa automática.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Dias de tolerância
          <Input type="number" min={0} max={30} step={1} required value={days} onChange={(e) => setDays(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">Multa única (% da prestação)
          <Input type="number" min={0} max={2} step="0.001" required value={percent} onChange={(e) => setPercent(e.target.value)} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={weeklyAgreed} onChange={(e) => setWeeklyAgreed(e.target.checked)} />
        O acordo prevê extensão semanal de 2%, sujeita ao limite aplicável.
      </label>
      <label className="grid gap-1 text-sm">Referência da cláusula ou acordo
        <Input required minLength={5} maxLength={191} value={reference} onChange={(e) => setReference(e.target.value)} />
      </label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        Confirmo que estas condições constam do acordo aplicável.</label>
      <Button type="submit" disabled={pending || !confirmed}>Guardar condições</Button>
    </form>
  </DetailSection>
}

export function ContractsModule({ rows }: { rows: ContratoRow[] }) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<ContratoRow>[] = [
    {
      key: 'contrato',
      header: 'Contrato',
      sortValue: (r) => r.numero_contrato,
      render: (r) => (
        <div>
          <p className="font-mono text-[13px] font-medium">{r.numero_contrato}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{formatDate(r.data_contrato)}</p>
        </div>
      ),
    },
    {
      key: 'devedor',
      header: 'Devedor',
      sortValue: (r) => `${r.name} ${r.sobrenome}`,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{fullName(r)}</p>
          <p className="truncate text-xs text-muted-foreground">
            Credor: {r.credor_nome} {r.credor_sobrenome.split(' ')[0]}
            {r.participantes > 1 ? ` +${r.participantes - 1}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'valor',
      header: 'Capital',
      sortValue: (r) => r.valor_emprestimo,
      align: 'right',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-medium tabular-nums">{formatKzCompact(r.valor_emprestimo)}</p>
          <p className="text-[11px] text-muted-foreground">
            {formatPercent(r.taxa_juros, 2)}/mês · {r.quantidade_parcelas}x
          </p>
        </div>
      ),
    },
    {
      key: 'progresso',
      header: 'Reembolso',
      sortValue: (r) => (r.total_devido > 0 ? r.pago / r.total_devido : 0),
      render: (r) => {
        const pct = r.total_devido > 0 ? Math.min(100, (r.pago / r.total_devido) * 100) : 0
        return (
          <div className="w-28">
            <div className="mb-1 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
              <span>
                {r.pagas}/{r.n_parcelas}
              </span>
              <span className="tabular-nums">{Math.round(pct)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn('h-full rounded-full', r.vencidas > 0 ? 'bg-destructive' : 'bg-chart-2')}
                style={{ width: `${Math.max(2, pct)}%` }}
              />
            </div>
          </div>
        )
      },
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'proximo',
      header: 'Próx. vencimento',
      sortValue: (r) => r.proximo_vencimento ?? '',
      align: 'right',
      render: (r) => (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {r.proximo_vencimento ? formatDate(r.proximo_vencimento) : '—'}
        </span>
      ),
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['numero_contrato', 'name', 'sobrenome', 'email', 'credor_nome', 'credor_sobrenome', 'banco']}
        searchPlaceholder="Contrato, devedor, credor ou banco…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: CONTRATO_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        emptyTitle="Sem contratos"
        emptyDescription="Aceite uma proposta para gerar o primeiro contrato."
      />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? `Contrato ${selected.numero_contrato}` : ''}
        subtitle={
          selected
            ? `${fullName({ name: selected.name, sobrenome: selected.sobrenome })} · financiado por ${selected.credor_nome} ${selected.credor_sobrenome}`
            : undefined
        }
        className="sm:max-w-2xl"
      >
        {selected && <ContractDetail row={selected} />}
      </DetailSheet>
    </>
  )
}

function ContractDetail({ row }: { row: ContratoRow }) {
  const router = useRouter()
  const { data, isLoading, mutate } = useSWR(['contract-detail', row.id], () => getContractDetail(row.id))

  const [parcelaId, setParcelaId] = React.useState('')
  const [valor, setValor] = React.useState('')
  const [metodo, setMetodo] = React.useState('TRANSFERENCIA')
  const [referencia, setReferencia] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)

  const emAberto = (data?.parcelas ?? []).filter((p) => p.status !== 'PAGA')
  const parcelaSel = emAberto.find((p) => String(p.id) === parcelaId) ?? emAberto[0]
  const emFalta = parcelaSel ? Math.round((parcelaSel.principal + parcelaSel.juros + parcelaSel.multa - parcelaSel.pago) * 100) / 100 : 0
  const valorFinal = valor === '' ? emFalta : Number(valor)
  const pct = row.total_devido > 0 ? Math.min(100, (row.pago / row.total_devido) * 100) : 0
  const podeReceber = row.status === 'ATIVO' || row.status === 'EM_ATRASO' || row.status === 'EM_INCUMPRIMENTO'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!parcelaSel || submitting) return
    setSubmitting(true)
    const res = await registarPagamento({
      contratoId: row.id,
      parcelaId: parcelaSel.id,
      valor: valorFinal,
      metodo: metodo as 'TRANSFERENCIA',
      referencia,
    })
    setSubmitting(false)
    if (res.ok) {
      toast.success(res.message ?? 'Pagamento registado.')
      setParcelaId('')
      setValor('')
      setReferencia('')
      await mutate()
      router.refresh()
    } else {
      toast.error(res.error)
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.status} />
        {row.vencidas > 0 && <StatusBadge label={`${row.vencidas} parcela(s) vencida(s)`} tone="bad" />}
        {row.banco && <StatusBadge label={`Banco: ${row.banco}`} tone="neutral" dot={false} />}
      </div>

      <DetailSection title="Reembolso">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="font-mono text-sm tabular-nums">
            {formatKz(row.pago)} <span className="text-muted-foreground">/ {formatKz(row.total_devido)}</span>
          </p>
          <p className="font-mono text-sm font-semibold tabular-nums">{formatPercent(pct, 0)}</p>
        </div>
        <Progress value={pct} className="h-2" />
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <DetailField label="Capital">
            <span className="font-mono tabular-nums">{formatKzCompact(row.valor_emprestimo)}</span>
          </DetailField>
          <DetailField label="Taxa mensal">
            <span className="font-mono tabular-nums">{formatPercent(row.taxa_juros, 2)}</span>
          </DetailField>
          <DetailField label="Prestação">
            <span className="font-mono tabular-nums">{row.valor_parcela ? formatKz(row.valor_parcela) : '—'}</span>
          </DetailField>
          <DetailField label="Parcelas pagas">
            <span className="font-mono tabular-nums">
              {row.pagas} de {row.n_parcelas}
            </span>
          </DetailField>
          <DetailField label="Método de pagamento">{statusMeta(row.metodo_pagamento).label}</DetailField>
          <DetailField label="Multa por atraso">
            <span className="font-mono tabular-nums">{formatKz(row.multa_atraso)}</span>
          </DetailField>
          <DetailField label="Taxa de mora">
            <span className="font-mono tabular-nums">{formatPercent(row.taxa_atraso, 2)}/dia</span>
          </DetailField>
          <DetailField label="Vencimento final">{formatDate(row.data_vencimento)}</DetailField>
        </dl>
      </DetailSection>

      <CollectionPolicyForm row={row} />
      {podeReceber && (
        <DetailSection title="Registar pagamento" action={<BanknoteIcon className="size-4 text-muted-foreground" />}>
          {isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" /> A carregar prestações…
            </p>
          ) : emAberto.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todas as prestações deste contrato estão liquidadas.</p>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="pp-parcela">Prestação</Label>
                <SelectNative
                  id="pp-parcela"
                  value={parcelaSel ? String(parcelaSel.id) : ''}
                  onChange={(e) => {
                    setParcelaId(e.target.value)
                    setValor('')
                  }}
                >
                  {emAberto.map((p) => (
                    <option key={p.id} value={p.id}>
                      N.º {p.numero} · vence {formatDate(p.vencimento)} · em falta{' '}
                      {formatKz(p.principal + p.juros + p.multa - p.pago).replace(' Kz', ' Kz')} · {statusMeta(p.status).label}
                    </option>
                  ))}
                </SelectNative>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pp-valor">Valor (Kz)</Label>
                <Input
                  id="pp-valor"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={emFalta}
                  step="0.01"
                  value={valor === '' ? String(emFalta) : valor}
                  onChange={(e) => setValor(e.target.value)}
                  className="h-9 bg-background font-mono tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pp-metodo">Método</Label>
                <SelectNative id="pp-metodo" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                  {['TRANSFERENCIA', 'MULTICAIXA', 'EXPRESS', 'DINHEIRO', 'CHEQUE'].map((m) => (
                    <option key={m} value={m}>
                      {statusMeta(m).label}
                    </option>
                  ))}
                </SelectNative>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pp-ref">Referência</Label>
                <Input
                  id="pp-ref"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  placeholder="Ex.: TRF-2026-001234"
                  className="h-9 bg-background"
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="h-9 w-full" disabled={submitting || valorFinal <= 0 || valorFinal > emFalta}>
                  {submitting && <Loader2Icon className="size-4 animate-spin" />}
                  Registar {formatKz(valorFinal)}
                </Button>
              </div>
              {valorFinal > emFalta && (
                <p className="text-xs text-destructive sm:col-span-2">
                  O valor excede o montante em dívida desta prestação.
                </p>
              )}
            </form>
          )}
        </DetailSection>
      )}

      <DetailSection title="Plano de prestações">
        {isLoading || !data ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" /> A carregar plano de prestações…
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-[10px] tracking-wide text-muted-foreground uppercase">
                  <th className="px-2.5 py-2 font-medium">N.º</th>
                  <th className="px-2.5 py-2 font-medium">Vencimento</th>
                  <th className="px-2.5 py-2 text-right font-medium">Principal</th>
                  <th className="px-2.5 py-2 text-right font-medium">Juros</th>
                  <th className="px-2.5 py-2 text-right font-medium">Pago</th>
                  <th className="px-2.5 py-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.parcelas.map((p) => (
                  <tr key={p.id} className="border-b border-border/60 last:border-b-0">
                    <td className="px-2.5 py-2 font-mono">{p.numero}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap">{formatDate(p.vencimento)}</td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">{formatKz(p.principal)}</td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">{formatKz(p.juros)}</td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">{p.pago > 0 ? formatKz(p.pago) : '—'}</td>
                    <td className="px-2.5 py-2">
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DetailSection>

      <DetailSection title="Credores da operação" action={<UsersIcon className="size-4 text-muted-foreground" />}>
        {isLoading || !data ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" /> A carregar participantes…
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.participantes.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{fullName({ name: p.nome, sobrenome: p.sobrenome })}</p>
                  <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-xs tabular-nums">{formatPercent(p.percentual, 0)} · {formatKzCompact(p.contribuido)}</p>
                  <p className="text-[11px] text-muted-foreground">a receber {formatKzCompact(p.receber)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DetailSection>

      {data && data.pagamentos.length > 0 && (
        <DetailSection title="Pagamentos registados">
          <ul className="flex flex-col gap-1.5">
            {data.pagamentos.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-muted-foreground">
                  {formatDate(p.data)} · {statusMeta(p.metodo).label}
                  {p.parcela ? ` · parcela ${p.parcela}` : ''}
                  {p.referencia ? ` · ${p.referencia}` : ''}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-mono tabular-nums">{formatKz(p.valor)}</span>
                  <StatusBadge status={p.status} />
                </span>
              </li>
            ))}
          </ul>
        </DetailSection>
      )}

      <DetailSection title="Estado do contrato">
        <div className="flex flex-wrap gap-2">
          {(TRANSICOES[row.status] ?? []).map((s) => (
            <ActionButton
              key={s}
              size="sm"
              variant={s === 'CANCELADO' || s === 'INCOBRAVEL' ? 'destructive' : s === 'ATIVO' ? 'outline' : 'secondary'}
              action={() => updateContractStatus({ id: row.id, status: s })}
              confirm={
                s === 'CANCELADO' || s === 'INCOBRAVEL' || s === 'CONCLUIDO'
                  ? {
                      title: `Marcar contrato como ${statusMeta(s).label.toLowerCase()}?`,
                      description:
                        s === 'CONCLUIDO'
                          ? 'Confirme que todas as prestações foram liquidadas. O devedor é notificado.'
                          : 'O devedor é notificado e o contrato sai da carteira ativa. A operação pode ser revertida.',
                      confirmLabel: 'Confirmar',
                    }
                  : undefined
              }
            >
              {s === 'ATIVO' ? 'Reativar' : statusMeta(s).label}
            </ActionButton>
          ))}
        </div>
      </DetailSection>
    </>
  )
}
