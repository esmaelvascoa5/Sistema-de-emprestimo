'use client'

import * as React from 'react'
import { CheckIcon, HandshakeIcon, XIcon } from 'lucide-react'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { acceptProposal, rejectProposal } from '@/app/actions/proposals'
import { PROPOSTA_STATUS, statusMeta } from '@/lib/status'
import { formatDate, formatKz, formatKzCompact, formatPercent, fullName } from '@/lib/format'

export type PropostaRow = {
  id: number
  pedido_emprestimo_id: number
  valor_oferecido: number
  taxa_juros: number
  quantidade_parcelas: number
  data_primeira_prestacao: string | null
  data_validade_final: string | null
  periodicidade: string
  status: string
  observacao: string | null
  data_proposta: string
  data_expiracao: string | null
  pedido_valor: number
  finalidade: string
  pedido_parcelas: number
  pedido_taxa: number
  pedido_status: string
  solicitante_nome: string
  solicitante_sobrenome: string
  credor_nome: string
  credor_sobrenome: string
  credor_email: string
}

export function ProposalsModule({ rows }: { rows: PropostaRow[] }) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<PropostaRow>[] = [
    {
      key: 'proposta',
      header: 'Proposta',
      sortValue: (r) => r.id,
      render: (r) => (
        <div>
          <p className="font-medium">N.º {String(r.id).padStart(4, '0')}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{formatDate(r.data_proposta)}</p>
        </div>
      ),
    },
    {
      key: 'pedido',
      header: 'Pedido / Requerente',
      sortValue: (r) => r.finalidade,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.finalidade}</p>
          <p className="truncate text-xs text-muted-foreground">
            Pedido n.º {String(r.pedido_emprestimo_id).padStart(4, '0')} · {fullName({ name: r.solicitante_nome, sobrenome: r.solicitante_sobrenome })}
          </p>
        </div>
      ),
    },
    {
      key: 'credor',
      header: 'Credor',
      sortValue: (r) => `${r.credor_nome} ${r.credor_sobrenome}`,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{fullName({ name: r.credor_nome, sobrenome: r.credor_sobrenome })}</p>
          <p className="truncate text-xs text-muted-foreground">{r.credor_email}</p>
        </div>
      ),
    },
    {
      key: 'termos',
      header: 'Condições',
      sortValue: (r) => r.valor_oferecido,
      align: 'right',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-medium tabular-nums">{formatKz(r.valor_oferecido)}</p>
          <p className="text-[11px] text-muted-foreground">
            {r.quantidade_parcelas}x · {formatPercent(r.taxa_juros, 2)}/mês
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'pedido_status',
      header: 'Pedido',
      sortValue: (r) => r.pedido_status,
      render: (r) => <StatusBadge status={r.pedido_status} dot={false} />,
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['finalidade', 'credor_nome', 'credor_sobrenome', 'credor_email', 'solicitante_nome', 'solicitante_sobrenome']}
        searchPlaceholder="Pedido, credor ou requerente…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: PROPOSTA_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        emptyTitle="Sem propostas"
        emptyDescription="Ainda não existem propostas de credores para os filtros selecionados."
      />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? `Proposta n.º ${String(selected.id).padStart(4, '0')} · ${selected.finalidade}` : ''}
        subtitle={selected ? `Apresentada a ${formatDate(selected.data_proposta)} por ${fullName({ name: selected.credor_nome, sobrenome: selected.credor_sobrenome })}` : undefined}
      >
        {selected && <ProposalDetail row={selected} />}
      </DetailSheet>
    </>
  )
}

function ProposalDetail({ row }: { row: PropostaRow }) {
  const total = row.valor_oferecido * (1 + (row.taxa_juros / 100) * row.quantidade_parcelas)
  const parcela = total / row.quantidade_parcelas
  const juros = total - row.valor_oferecido
  const cobertura = row.pedido_valor > 0 ? (row.valor_oferecido / row.pedido_valor) * 100 : 0
  const podeDecidir = row.status === 'PENDENTE' && row.pedido_status !== 'APROVADO' && row.pedido_status !== 'CANCELADO' && row.pedido_status !== 'REJEITADO'

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.status} />
        <StatusBadge status={row.pedido_status} dot={false} />
      </div>

      <DetailSection title="Comparação com o pedido">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Pedido</p>
            <p className="mt-2 font-display text-xl font-semibold tabular-nums">{formatKzCompact(row.pedido_valor)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {row.pedido_parcelas} prestações · {formatPercent(row.pedido_taxa, 2)}/mês
            </p>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
            <p className="font-mono text-[10px] tracking-widest text-primary uppercase">Proposta</p>
            <p className="mt-2 font-display text-xl font-semibold tabular-nums">{formatKzCompact(row.valor_oferecido)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {row.quantidade_parcelas} prestações · {formatPercent(row.taxa_juros, 2)}/mês
            </p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <DetailField label="Cobertura do pedido">
            <span className="font-mono tabular-nums">{formatPercent(cobertura, 0)}</span>
          </DetailField>
          <DetailField label="Total a receber">
            <span className="font-mono tabular-nums">{formatKzCompact(total)}</span>
          </DetailField>
          <DetailField label="Juros totais">
            <span className="font-mono tabular-nums">{formatKzCompact(juros)}</span>
          </DetailField>
          <DetailField label="Prestação">
            <span className="font-mono tabular-nums">{formatKz(parcela)}</span>
          </DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Datas e periodicidade">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="Primeira prestação">{formatDate(row.data_primeira_prestacao)}</DetailField>
          <DetailField label="Periodicidade">{row.periodicidade === 'MENSAL' ? 'Mensal' : row.periodicidade}</DetailField>
          <DetailField label="Validade final">{formatDate(row.data_validade_final)}</DetailField>
          <DetailField label="Expiração da proposta">{formatDate(row.data_expiracao)}</DetailField>
        </dl>
        {row.observacao && (
          <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">{row.observacao}</p>
        )}
      </DetailSection>

      <DetailSection title="Partes envolvidas">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="Credor (dador)">
            {fullName({ name: row.credor_nome, sobrenome: row.credor_sobrenome })}
            <p className="mt-0.5 text-xs break-all text-muted-foreground">{row.credor_email}</p>
          </DetailField>
          <DetailField label="Requerente">
            {fullName({ name: row.solicitante_nome, sobrenome: row.solicitante_sobrenome })}
          </DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Decisão" action={<HandshakeIcon className="size-4 text-muted-foreground" />}>
        {podeDecidir ? (
          <div className="flex flex-wrap gap-2">
            <ActionButton
              action={() => acceptProposal({ id: row.id })}
              confirm={{
                title: 'Aceitar proposta e criar contrato?',
                description: `Será criado um contrato de ${formatKz(row.valor_oferecido)} em ${row.quantidade_parcelas} prestações de ${formatKz(parcela)}. As restantes propostas pendentes para este pedido são recusadas automaticamente e as partes são notificadas.`,
                confirmLabel: 'Aceitar e contratar',
              }}
            >
              <CheckIcon className="size-4" />
              Aceitar e criar contrato
            </ActionButton>
            <ActionButton
              variant="outline"
              action={() => rejectProposal({ id: row.id })}
              confirm={{
                title: 'Recusar proposta?',
                description: 'O credor é notificado de que a proposta não foi aceite.',
                confirmLabel: 'Recusar',
              }}
            >
              <XIcon className="size-4" />
              Recusar
            </ActionButton>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {row.status !== 'PENDENTE'
              ? `Esta proposta está ${statusMeta(row.status).label.toLowerCase()} e já não admite decisão.`
              : `O pedido associado está ${statusMeta(row.pedido_status).label.toLowerCase()}, pelo que não é possível contratar a partir desta proposta.`}
          </p>
        )}
      </DetailSection>
    </>
  )
}
