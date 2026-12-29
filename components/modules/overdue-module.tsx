'use client'

import * as React from 'react'
import { AlarmClockIcon, MailIcon, PhoneIcon } from 'lucide-react'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { sendOverdueReminder, updateOverdueStatus } from '@/app/actions/overdue'
import { ATRASO_STATUS, statusMeta } from '@/lib/status'
import { formatDate, formatKz, fullName } from '@/lib/format'
import { cn } from '@/lib/utils'

export type AtrasoRow = {
  id: number | null
  parcela_id: number
  dias_atraso: number
  valor_atraso: number
  multa: number
  status: string
  data_inicio_atraso: string
  contrato_id: number
  numero_contrato: string
  contrato_status: string
  numero_parcelas: number
  data_vencimento: string
  valor_pago: number
  usuario_id: string
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  total_contrato: number
  atrasos_contrato: number
}

export function OverdueModule({ rows }: { rows: AtrasoRow[] }) {
  const [selectedParcelaId, setSelectedParcelaId] = React.useState<number | null>(null)
  const selected = rows.find((r) => r.parcela_id === selectedParcelaId) ?? null

  const columns: Column<AtrasoRow>[] = [
    {
      key: 'devedor',
      header: 'Devedor',
      sortValue: (r) => `${r.name} ${r.sobrenome}`,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{fullName(r)}</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {r.numero_contrato} · parcela {r.numero_parcelas}
          </p>
        </div>
      ),
    },
    {
      key: 'dias',
      header: 'Atraso',
      sortValue: (r) => r.dias_atraso,
      render: (r) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums',
            r.status === 'ABERTO'
              ? r.dias_atraso > 30
                ? 'bg-destructive/15 text-destructive'
                : 'bg-primary/15 text-primary'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {r.dias_atraso} dias
        </span>
      ),
    },
    {
      key: 'valor',
      header: 'Em falta',
      sortValue: (r) => r.valor_atraso,
      align: 'right',
      render: (r) => <span className="font-mono text-xs font-medium tabular-nums">{formatKz(r.valor_atraso)}</span>,
    },
    {
      key: 'multa',
      header: 'Multa',
      sortValue: (r) => r.multa,
      align: 'right',
      render: (r) => <span className="font-mono text-xs tabular-nums text-destructive">{formatKz(r.multa)}</span>,
    },
    {
      key: 'vencimento',
      header: 'Venceu em',
      sortValue: (r) => r.data_vencimento,
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(r.data_vencimento)}</span>,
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
        getRowId={(r) => r.id ?? r.parcela_id}
        searchKeys={['name', 'sobrenome', 'email', 'numero_contrato']}
        searchPlaceholder="Devedor ou contrato…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: ATRASO_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedParcelaId(r.parcela_id)}
        emptyTitle="Carteira em dia"
        emptyDescription="Não existem registos de atraso para os filtros aplicados."
      />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedParcelaId(null)}
        title={selected ? `Atraso · ${selected.numero_contrato}` : ''}
        subtitle={selected ? `${fullName(selected)} · parcela ${selected.numero_parcelas} vencida a ${formatDate(selected.data_vencimento)}` : undefined}
      >
        {selected && <OverdueDetail row={selected} />}
      </DetailSheet>
    </>
  )
}

function OverdueDetail({ row }: { row: AtrasoRow }) {
  const atrasoId = row.id
  const podeRegularizar = row.status !== 'REGULARIZADO'
  const podeNegociar = row.status === 'ABERTO'
  const podeReabrir = row.status === 'NEGOCIADO'

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.status} />
        <StatusBadge status={row.contrato_status} dot={false} />
        <span className="inline-flex items-center gap-1 font-mono text-xs text-destructive">
          <AlarmClockIcon className="size-3.5" />
          {row.dias_atraso} dias
        </span>
      </div>

      <DetailSection title="Valores em dívida">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <DetailField label="Parcela em falta">
            <span className="font-mono tabular-nums">{formatKz(row.valor_atraso)}</span>
          </DetailField>
          <DetailField label="Multa acumulada">
            <span className="font-mono tabular-nums text-destructive">{formatKz(row.multa)}</span>
          </DetailField>
          <DetailField label="Total do contrato">
            <span className="font-mono tabular-nums">{formatKz(row.total_contrato)}</span>
          </DetailField>
          <DetailField label="Atrasos no contrato">
            <span className="font-mono tabular-nums">{row.atrasos_contrato}</span>
          </DetailField>
          <DetailField label="Início do atraso">{formatDate(row.data_inicio_atraso)}</DetailField>
          <DetailField label="Vencimento">{formatDate(row.data_vencimento)}</DetailField>
          <DetailField label="Já pago nesta parcela">
            <span className="font-mono tabular-nums">{formatKz(row.valor_pago)}</span>
          </DetailField>
          <DetailField label="Devedor">{fullName(row)}</DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Contactos para cobrança">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DetailField label="E-mail">
            <span className="flex items-start gap-1.5">
              <MailIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span className="break-all">{row.email}</span>
            </span>
          </DetailField>
          <DetailField label="Telefone">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <PhoneIcon className="size-3.5 shrink-0 text-muted-foreground" />
              {row.telefone ?? '—'}
            </span>
          </DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Ações de cobrança">
        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="outline"
            action={() => sendOverdueReminder({ parcelaId: row.parcela_id })}
            confirm={{
              title: 'Enviar cobrança ao devedor?',
              description: `Será enviada uma notificação sobre ${formatKz(row.valor_atraso)} em falta na prestação ${row.numero_parcelas}.`,
              confirmLabel: 'Enviar cobrança',
            }}
          >
            Enviar cobrança
          </ActionButton>
          {atrasoId !== null && podeNegociar && (
            <ActionButton
              variant="outline"
              action={() => updateOverdueStatus({ id: atrasoId, status: 'NEGOCIADO' })}
              onSuccess={() => undefined}
            >
              Marcar em negociação
            </ActionButton>
          )}
          {atrasoId !== null && podeReabrir && (
            <ActionButton variant="outline" action={() => updateOverdueStatus({ id: atrasoId, status: 'ABERTO' })}>
              Reabrir atraso
            </ActionButton>
          )}
          {atrasoId !== null && podeRegularizar && (
            <ActionButton
              action={() => updateOverdueStatus({ id: atrasoId, status: 'REGULARIZADO' })}
              confirm={{
                title: 'Regularizar atraso?',
                description:
                  'A parcela é marcada como paga, a multa é cancelada e o contrato regressa a ativo (ou concluído, se não restarem parcelas em aberto).',
                confirmLabel: 'Regularizar',
              }}
            >
              Regularizar atraso
            </ActionButton>
          )}
        </div>
        {row.status === 'REGULARIZADO' && (
          <p className="mt-2 text-xs text-muted-foreground">
            Este registo de atraso está fechado e não pode ser reaberto.
          </p>
        )}
      </DetailSection>
    </>
  )
}
