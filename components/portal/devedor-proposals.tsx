'use client'

import * as React from 'react'
import { CheckIcon, HandshakeIcon, MailIcon, PhoneIcon, XIcon } from 'lucide-react'
import { ActionButton } from '@/components/action-button'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { respondToOwnProposal } from '@/app/actions/devedor'
import { formatDate, formatKz, formatPercent, fullName } from '@/lib/format'
import type { PropostaDevedor } from '@/lib/queries/portal'

export function DevedorProposals({ rows }: { rows: PropostaDevedor[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="Sem propostas recebidas"
        description="Quando um credor apresentar uma proposta a um dos seus pedidos, ela aparece aqui para aceitar ou recusar."
      />
    )
  }

  return (
    <ul className="flex flex-col gap-4">
      {rows.map((p) => {
        const total = p.valor_oferecido * (1 + (p.taxa_juros / 100) * p.quantidade_parcelas)
        const parcela = total / p.quantidade_parcelas
        const podeDecidir =
          p.status === 'PENDENTE' && (p.pedido_status === 'PENDENTE' || p.pedido_status === 'EM_ANALISE')
        return (
          <li key={p.id} className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-semibold">{fullName(p)}</h2>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Proposta para <span className="font-medium text-foreground">{p.finalidade}</span> · pedido n.º
                  {String(p.pedido_emprestimo_id).padStart(4, '0')} de {formatKz(p.valor_solicitado)} · recebida a{' '}
                  {formatDate(p.data_proposta)}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-sm font-semibold tabular-nums">{formatKz(p.valor_oferecido)}</p>
                <p className="text-[11px] text-muted-foreground">
                  {p.quantidade_parcelas}x de {formatKz(parcela)} · {formatPercent(p.taxa_juros, 2)}/mês
                </p>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Montante</dt>
                <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(p.valor_oferecido)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Taxa mensal</dt>
                <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatPercent(p.taxa_juros, 2)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  Total a pagar
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(total)}</dd>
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

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <MailIcon className="size-3.5" />
                {p.email}
              </span>
              {p.telefone && (
                <span className="flex items-center gap-1.5">
                  <PhoneIcon className="size-3.5" />
                  {p.telefone}
                </span>
              )}
            </div>

            {podeDecidir ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionButton
                  size="sm"
                  action={() => respondToOwnProposal({ id: p.id, decision: 'ACEITE' })}
                  confirm={{
                    title: 'Aceitar esta proposta?',
                    description:
                      'Será criado automaticamente um contrato com o plano de prestações desta proposta. As restantes propostas do pedido são recusadas.',
                    confirmLabel: 'Aceitar e criar contrato',
                  }}
                >
                  <CheckIcon className="size-4" />
                  Aceitar proposta
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="outline"
                  action={() => respondToOwnProposal({ id: p.id, decision: 'RECUSADA' })}
                  confirm={{
                    title: 'Recusar esta proposta?',
                    description: 'O credor é notificado e a proposta fica recusada.',
                    confirmLabel: 'Recusar',
                  }}
                >
                  <XIcon className="size-4" />
                  Recusar
                </ActionButton>
              </div>
            ) : p.status === 'PENDENTE' ? (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                <HandshakeIcon className="size-3.5" />
                O pedido já não admite decisão sobre esta proposta.
              </p>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
