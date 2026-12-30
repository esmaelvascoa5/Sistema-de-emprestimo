'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { CheckIcon, Loader2Icon, SplitIcon, XIcon } from 'lucide-react'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { confirmPayment, getPaymentDetail, rejectPayment } from '@/app/actions/payments'
import { PAGAMENTO_STATUS, statusMeta } from '@/lib/status'
import { formatDate, formatDateTime, formatKz, formatKzCompact, formatPercent, fullName } from '@/lib/format'

export type PagamentoRow = {
  id: number
  valor: number
  metodo_pagamento: string
  referencia: string | null
  data_pagamento: string
  status: string
  contrato_id: number
  numero_contrato: string
  numero_parcelas: number | null
  name: string
  sobrenome: string
  email: string
  distribuido: number
  n_distribuicoes: number
}

export function PaymentsModule({ rows }: { rows: PagamentoRow[] }) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<PagamentoRow>[] = [
    {
      key: 'pagamento',
      header: 'Pagamento',
      sortValue: (r) => r.id,
      render: (r) => (
        <div>
          <p className="font-medium">N.º {String(r.id).padStart(4, '0')}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{formatDateTime(r.data_pagamento)}</p>
        </div>
      ),
    },
    {
      key: 'contrato',
      header: 'Contrato / Devedor',
      sortValue: (r) => r.numero_contrato,
      render: (r) => (
        <div className="min-w-0">
          <p className="font-mono text-[13px] font-medium">
            {r.numero_contrato}
            {r.numero_parcelas ? <span className="text-muted-foreground"> · parcela {r.numero_parcelas}</span> : null}
          </p>
          <p className="truncate text-xs text-muted-foreground">{fullName(r)}</p>
        </div>
      ),
    },
    {
      key: 'valor',
      header: 'Valor',
      sortValue: (r) => r.valor,
      align: 'right',
      render: (r) => <span className="font-mono text-xs font-medium tabular-nums">{formatKz(r.valor)}</span>,
    },
    {
      key: 'metodo',
      header: 'Método',
      sortValue: (r) => r.metodo_pagamento,
      render: (r) => (
        <div>
          <p className="text-sm">{statusMeta(r.metodo_pagamento).label}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{r.referencia ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'dist',
      header: 'Distribuição',
      sortValue: (r) => r.distribuido,
      align: 'right',
      render: (r) =>
        r.n_distribuicoes > 0 ? (
          <div>
            <p className="font-mono text-xs tabular-nums">{formatKzCompact(r.distribuido)}</p>
            <p className="text-[11px] text-muted-foreground">
              {r.n_distribuicoes} {r.n_distribuicoes === 1 ? 'credor' : 'credores'}
            </p>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['numero_contrato', 'name', 'sobrenome', 'email', 'referencia']}
        searchPlaceholder="Contrato, devedor ou referência…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: PAGAMENTO_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        emptyTitle="Sem pagamentos"
        emptyDescription="Ainda não foram registados pagamentos."
      />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? `Pagamento n.º ${String(selected.id).padStart(4, '0')}` : ''}
        subtitle={selected ? `${selected.numero_contrato} · ${formatKz(selected.valor)}` : undefined}
      >
        {selected && <PaymentDetailView row={selected} onClosed={() => setSelectedId(null)} />}
      </DetailSheet>
    </>
  )
}

function PaymentDetailView({ row, onClosed }: { row: PagamentoRow; onClosed: () => void }) {
  const router = useRouter()
  const { data, isLoading, mutate } = useSWR(['payment-detail', row.id], () => getPaymentDetail(row.id))

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.status} />
        <StatusBadge status={row.metodo_pagamento} dot={false} />
      </div>

      <DetailSection title="Detalhes do pagamento">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="Valor">
            <span className="font-mono text-base font-semibold tabular-nums">{formatKz(row.valor, true)}</span>
          </DetailField>
          <DetailField label="Data">
            {formatDateTime(row.data_pagamento)}
          </DetailField>
          <DetailField label="Contrato">{row.numero_contrato}</DetailField>
          <DetailField label="Parcela">{row.numero_parcelas ? `N.º ${row.numero_parcelas}` : 'Sem parcela associada'}</DetailField>
          <DetailField label="Devedor">{fullName(row)}</DetailField>
          <DetailField label="E-mail">{row.email}</DetailField>
          <DetailField label="Referência">{row.referencia ?? '—'}</DetailField>
          <DetailField label="Método">{statusMeta(row.metodo_pagamento).label}</DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Partilha entre credores" action={<SplitIcon className="size-4 text-muted-foreground" />}>
        {isLoading || !data ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" /> A calcular partilha…
          </p>
        ) : data.distribuicoes.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {data.distribuicoes.map((d, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{d.credor}</p>
                  <p className="text-[11px] text-muted-foreground">{formatDate(d.data)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-xs tabular-nums">{formatKz(d.valor)}</span>
                  <StatusBadge status={d.status} />
                </div>
              </li>
            ))}
          </ul>
        ) : data.previsto.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {data.previsto.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm">
                <span className="min-w-0 truncate">{p.credor}</span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                  {formatPercent(p.percentual, 0)} · {formatKz(p.valor)}
                </span>
              </li>
            ))}
            <li className="pt-1 text-xs text-muted-foreground">
              A partilha é executada automaticamente quando o pagamento for confirmado.
            </li>
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Sem credores associados a este contrato.</p>
        )}
      </DetailSection>

      {row.status === 'PENDENTE' ? (
        <DetailSection title="Decisão">
          <div className="flex flex-wrap gap-2">
            <ActionButton
              action={() => confirmPayment({ id: row.id })}
              confirm={{
                title: 'Confirmar pagamento?',
                description: `O pagamento de ${formatKz(row.valor)} será aplicado à parcela, distribuído pelos credores e o devedor notificado.`,
                confirmLabel: 'Confirmar pagamento',
              }}
              onSuccess={() => {
                void mutate()
                onClosed()
              }}
            >
              <CheckIcon className="size-4" />
              Confirmar pagamento
            </ActionButton>
            <ActionButton
              variant="destructive"
              action={() => rejectPayment({ id: row.id })}
              confirm={{
                title: 'Rejeitar pagamento?',
                description: 'O devedor será notificado de que o pagamento não foi confirmado.',
                confirmLabel: 'Rejeitar',
              }}
              onSuccess={() => {
                void mutate()
                onClosed()
                router.refresh()
              }}
            >
              <XIcon className="size-4" />
              Rejeitar
            </ActionButton>
          </div>
        </DetailSection>
      ) : (
        <DetailSection title="Decisão">
          <p className="text-sm text-muted-foreground">
            {row.status === 'CONFIRMADO'
              ? 'Pagamento confirmado e já refletido na parcela e nas distribuições.'
              : 'Pagamento rejeitado. O devedor foi notificado e pode submeter novo comprovativo.'}
          </p>
        </DetailSection>
      )}
    </>
  )
}
