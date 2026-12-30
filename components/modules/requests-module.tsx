'use client'

import * as React from 'react'
import Link from 'next/link'
import { Clock3Icon, FileTextIcon, HandshakeIcon, LandmarkIcon, MailIcon, PhoneIcon } from 'lucide-react'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { expireStaleRequests, updateRequestDescription, updateRequestStatus } from '@/app/actions/requests'
import { PEDIDO_STATUS, statusMeta } from '@/lib/status'
import { formatDate, formatKz, formatKzCompact, formatPercent, fullName } from '@/lib/format'

export type PedidoRow = {
  id: number
  valor_solicitado: number
  finalidade: string
  descricao: string | null
  taxa_juros: number
  data_solicitada: string
  data_limite: string | null
  quantidade_parcelas: number
  status: string
  usuario_id: string
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  municipio: string | null
  provincia: string | null
  propostas: number
  propostas_pendentes: number
  ofertas_banco: number
  numero_contrato: string | null
}

const FLOW: Record<string, string[]> = {
  PENDENTE: ['EM_ANALISE', 'APROVADO', 'REJEITADO', 'CANCELADO'],
  EM_ANALISE: ['APROVADO', 'REJEITADO', 'EXPIRADO'],
  APROVADO: ['CANCELADO'],
  REJEITADO: ['PENDENTE'],
  EXPIRADO: ['PENDENTE'],
  CANCELADO: [],
}

export function RequestsModule({ rows }: { rows: PedidoRow[] }) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<PedidoRow>[] = [
    {
      key: 'pedido',
      header: 'Pedido',
      sortValue: (r) => r.id,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.finalidade}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            N.º {String(r.id).padStart(4, '0')} · {formatDate(r.data_solicitada)}
          </p>
        </div>
      ),
    },
    {
      key: 'requerente',
      header: 'Requerente',
      sortValue: (r) => `${r.name} ${r.sobrenome}`,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{fullName(r)}</p>
          <p className="truncate text-xs text-muted-foreground">{r.municipio ?? '—'} · {r.provincia ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'valor',
      header: 'Montante',
      sortValue: (r) => r.valor_solicitado,
      align: 'right',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-medium tabular-nums">{formatKz(r.valor_solicitado)}</p>
          <p className="text-[11px] text-muted-foreground">
            {r.quantidade_parcelas}x · {formatPercent(r.taxa_juros, 2)}/mês
          </p>
        </div>
      ),
    },
    {
      key: 'propostas',
      header: 'Propostas',
      sortValue: (r) => r.propostas,
      align: 'center',
      render: (r) =>
        r.propostas > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums">
            {r.propostas}
            {r.propostas_pendentes > 0 && (
              <span className="size-1.5 rounded-full bg-primary" aria-label={`${r.propostas_pendentes} pendentes`} />
            )}
          </span>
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
    {
      key: 'limite',
      header: 'Prazo',
      sortValue: (r) => r.data_limite ?? '',
      align: 'right',
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(r.data_limite)}</span>,
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['finalidade', 'name', 'sobrenome', 'email', 'municipio', 'provincia']}
        searchPlaceholder="Finalidade, requerente ou localização…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: PEDIDO_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        toolbarEnd={
          <ActionButton
            variant="outline"
            size="sm"
            action={() => expireStaleRequests()}
            confirm={{
              title: 'Expirar pedidos fora do prazo?',
              description: 'Todos os pedidos pendentes cuja data-limite já passou passam a expirados e os requerentes são notificados.',
              confirmLabel: 'Expirar',
            }}
          >
            <Clock3Icon className="size-4" />
            Expirar fora do prazo
          </ActionButton>
        }
        emptyTitle="Sem pedidos"
        emptyDescription="Nenhum pedido corresponde aos filtros aplicados."
      />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? `${selected.finalidade}` : ''}
        subtitle={selected ? `Pedido n.º ${String(selected.id).padStart(4, '0')} · submetido a ${formatDate(selected.data_solicitada)}` : undefined}
      >
        {selected && <RequestDetail row={selected} />}
      </DetailSheet>
    </>
  )
}

function RequestDetail({ row }: { row: PedidoRow }) {
  const [nota, setNota] = React.useState(row.descricao ?? '')
  React.useEffect(() => {
    setNota(row.descricao ?? '')
  }, [row.id, row.descricao])

  const totalEstimado = row.valor_solicitado * (1 + (row.taxa_juros / 100) * row.quantidade_parcelas)
  const parcelaEstimada = totalEstimado / row.quantidade_parcelas
  const acoes = FLOW[row.status] ?? []

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.status} />
        {row.propostas_pendentes > 0 && (
          <StatusBadge label={`${row.propostas_pendentes} proposta(s) pendente(s)`} tone="warn" />
        )}
        {row.numero_contrato && <StatusBadge label={`Contrato ${row.numero_contrato}`} tone="ok" />}
      </div>

      <DetailSection title="Condições pedidas">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <DetailField label="Montante">
            <span className="font-mono whitespace-nowrap tabular-nums">{formatKzCompact(row.valor_solicitado)}</span>
          </DetailField>
          <DetailField label="Taxa mensal">
            <span className="font-mono whitespace-nowrap tabular-nums">{formatPercent(row.taxa_juros, 2)}</span>
          </DetailField>
          <DetailField label="Prestações">
            <span className="font-mono tabular-nums">{row.quantidade_parcelas}</span>
          </DetailField>
          <DetailField label="Total estimado">
            <span className="font-mono tabular-nums">{formatKzCompact(totalEstimado)}</span>
          </DetailField>
        </dl>
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          <FileTextIcon className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Prestação estimada de <span className="font-mono font-medium text-foreground">{formatKz(parcelaEstimada)}</span> em regime de juro
            simples. As condições finais são definidas na proposta aceite.
          </p>
        </div>
      </DetailSection>

      <DetailSection title="Requerente">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="Nome">{fullName(row)}</DetailField>
          <DetailField label="Telefone">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <PhoneIcon className="size-3.5 shrink-0 text-muted-foreground" />
              {row.telefone ?? '—'}
            </span>
          </DetailField>
          <DetailField label="E-mail">
            <span className="flex items-start gap-1.5">
              <MailIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span className="break-all">{row.email}</span>
            </span>
          </DetailField>
          <DetailField label="Localização">
            {row.municipio ?? '—'}
            {row.provincia ? ` · ${row.provincia}` : ''}
          </DetailField>
          <DetailField label="Data-limite">{formatDate(row.data_limite)}</DetailField>
          <DetailField label="Propostas recebidas">
            <span className="inline-flex items-center gap-1.5">
              <HandshakeIcon className="size-3.5 text-muted-foreground" />
              {row.propostas} ({row.propostas_pendentes} pendentes)
            </span>
          </DetailField>
          <DetailField label="Ofertas de bancos">
            <span className="inline-flex items-center gap-1.5">
              <LandmarkIcon className="size-3.5 text-muted-foreground" />
              {row.ofertas_banco}
            </span>
          </DetailField>
        </dl>
      </DetailSection>

      <DetailSection
        title="Ações de análise"
        action={
          <Button variant="ghost" size="xs" nativeButton={false} render={<Link href="/propostas" />}>
            Ver propostas
          </Button>
        }
      >
        {acoes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Este pedido não tem transições disponíveis.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {acoes.map((s) => {
              const variant = s === 'REJEITADO' || s === 'CANCELADO' ? 'destructive' : s === 'APROVADO' ? 'default' : 'outline'
              return (
                <ActionButton
                  key={s}
                  size="sm"
                  variant={variant}
                  action={() => updateRequestStatus({ id: row.id, status: s })}
                  confirm={
                    s === 'APROVADO'
                      ? {
                          title: 'Aprovar pedido?',
                          description:
                            'O pedido passa a aprovado e o requerente é notificado. Se ainda não existirem condições negociadas, são geradas as condições padrão do pedido.',
                          confirmLabel: 'Aprovar',
                        }
                      : s === 'REJEITADO' || s === 'CANCELADO'
                        ? {
                            title: s === 'REJEITADO' ? 'Rejeitar pedido?' : 'Cancelar pedido?',
                            description: 'O requerente é notificado e o pedido sai da fila de análise.',
                            confirmLabel: statusMeta(s).label,
                          }
                        : undefined
                  }
                >
                  {statusMeta(s).label}
                </ActionButton>
              )
            })}
          </div>
        )}
      </DetailSection>

      <DetailSection title="Nota interna">
        <Textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Observações visíveis apenas para a administração…"
          className="bg-background"
        />
        <div className="mt-2 flex justify-end">
          <ActionButton size="sm" variant="outline" action={() => updateRequestDescription({ id: row.id, descricao: nota })}>
            Guardar nota
          </ActionButton>
        </div>
      </DetailSection>
    </>
  )
}
