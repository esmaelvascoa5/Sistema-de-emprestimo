'use client'

import * as React from 'react'
import { MapPinIcon, Undo2Icon } from 'lucide-react'
import { ActionButton } from '@/components/action-button'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { withdrawProposal } from '@/app/actions/credor'
import { formatDate, formatKz, formatPercent, fullName } from '@/lib/format'
import type { PropostaCredor } from '@/lib/queries/portal'

const PERIOD_LABEL: Record<string, string> = {
  MENSAL: 'mensal',
  QUINZENAL: 'quinzenal',
  SEMANAL: 'semanal',
}

export function CredorPropostas({ rows }: { rows: PropostaCredor[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="Ainda não apresentou propostas"
        description="Explore os pedidos em aberto e apresente a sua primeira proposta de financiamento."
      />
    )
  }

  return (
    <ul className="flex flex-col gap-4">
      {rows.map((p) => {
        const total = p.valor_oferecido * (1 + (p.taxa_juros / 100) * p.quantidade_parcelas)
        const parcela = total / p.quantidade_parcelas
        return (
          <li key={p.id} className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-semibold">{p.finalidade}</h2>
                  <StatusBadge status={p.status} />
                  <StatusBadge status={p.pedido_status} dot={false} />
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
                    Pedido n.º {String(p.pedido_emprestimo_id).padStart(4, '0')} · proposto a{' '}
                    {formatDate(p.data_proposta)}
                  </span>
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-sm font-semibold tabular-nums">{formatKz(p.valor_oferecido)}</p>
                <p className="text-[11px] text-muted-foreground">
                  {p.quantidade_parcelas}x de {formatKz(parcela)} ({PERIOD_LABEL[p.periodicidade] ?? p.periodicidade}) ·{' '}
                  {formatPercent(p.taxa_juros, 2)}/mês
                </p>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Financiado</dt>
                <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(p.valor_oferecido)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  Retorno esperado
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(total)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  Pedido original
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(p.valor_solicitado)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  Primeira prestação
                </dt>
                <dd className="mt-1 text-sm font-medium">{formatDate(p.data_primeira_prestacao)}</dd>
              </div>
            </dl>

            {p.observacao && (
              <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm leading-relaxed text-muted-foreground">
                {p.observacao}
              </p>
            )}

            {p.status === 'PENDENTE' && (
              <div className="mt-4">
                <ActionButton
                  size="sm"
                  variant="outline"
                  action={() => withdrawProposal({ id: p.id })}
                  confirm={{
                    title: 'Retirar esta proposta?',
                    description: 'A proposta deixa de estar disponível para o requerente aceitar.',
                    confirmLabel: 'Retirar',
                  }}
                >
                  <Undo2Icon className="size-4" />
                  Retirar proposta
                </ActionButton>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
