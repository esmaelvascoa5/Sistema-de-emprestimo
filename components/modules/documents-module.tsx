'use client'

import * as React from 'react'
import { CheckIcon, IdCardIcon, XIcon } from 'lucide-react'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { reviewDocument, verifyDocumentNumber } from '@/app/actions/documents'
import { DOCUMENTO_STATUS, statusMeta } from '@/lib/status'
import { formatDate, fullName } from '@/lib/format'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export type DocumentoRow = {
  id: number
  usuario_id: string
  tipo_documento: string
  numero_documento: string
  data_emissao: string | null
  data_validacao: string | null
  status: string
  numero_lido: string | null
  numero_confere: string
  tem_frente: boolean | number
  tem_verso: boolean | number
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  municipio: string | null
  provincia: string | null
}

export function DocumentsModule({ rows }: { rows: DocumentoRow[] }) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<DocumentoRow>[] = [
    {
      key: 'doc',
      header: 'Documento',
      sortValue: (r) => r.tipo_documento,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
            <IdCardIcon className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{statusMeta(r.tipo_documento).label}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{r.numero_documento}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'titular',
      header: 'Titular',
      sortValue: (r) => `${r.name} ${r.sobrenome}`,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{fullName(r)}</p>
          <p className="truncate text-xs text-muted-foreground">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'local',
      header: 'Localização',
      sortValue: (r) => r.provincia ?? '',
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.municipio ?? '—'}
          {r.provincia ? ` · ${r.provincia}` : ''}
        </span>
      ),
    },
    {
      key: 'emissao',
      header: 'Emissão',
      sortValue: (r) => r.data_emissao ?? '',
      align: 'right',
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(r.data_emissao)}</span>,
    },
    {
      key: 'validacao',
      header: 'Validação',
      sortValue: (r) => r.data_validacao ?? '',
      align: 'right',
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(r.data_validacao)}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
  ]

  const tipoOptions = Array.from(new Set(rows.map((r) => r.tipo_documento)))

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['name', 'sobrenome', 'email', 'numero_documento']}
        searchPlaceholder="Titular ou número do documento…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: DOCUMENTO_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
          {
            key: 'tipo',
            label: 'Tipo',
            options: tipoOptions.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.tipo_documento === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        emptyTitle="Sem documentos"
        emptyDescription="Não existem documentos submetidos para estes filtros."
      />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? statusMeta(selected.tipo_documento).label : ''}
        subtitle={selected ? `${fullName(selected)} · n.º ${selected.numero_documento}` : undefined}
      >
        {selected && <DocumentDetail row={selected} />}
      </DetailSheet>
    </>
  )
}

function DocumentDetail({ row }: { row: DocumentoRow }) {
  const [numeroLido, setNumeroLido] = React.useState(row.numero_lido ?? '')
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.status} />
        {row.data_validacao && <StatusBadge label={`Validado a ${formatDate(row.data_validacao)}`} tone="ok" dot={false} />}
      </div>

      <DetailSection title="Registo de identificação">
        {(Boolean(row.tem_frente) || Boolean(row.tem_verso)) ? (
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Boolean(row.tem_frente) && (
              <figure className="rounded-lg border border-border bg-background p-2">
                <img src={`/api/admin/kyc/${row.id}/front`} alt={`Frente do documento ${row.numero_documento}`} className="max-h-72 w-full rounded object-contain" />
                <figcaption className="mt-1 text-xs text-muted-foreground">Frente do documento</figcaption>
              </figure>
            )}
            {Boolean(row.tem_verso) && (
              <figure className="rounded-lg border border-border bg-background p-2">
                <img src={`/api/admin/kyc/${row.id}/back`} alt={`Verso do documento ${row.numero_documento}`} className="max-h-72 w-full rounded object-contain" />
                <figcaption className="mt-1 text-xs text-muted-foreground">Verso do documento</figcaption>
              </figure>
            )}
          </div>
        ) : (
          <p className="mb-4 rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">O utilizador ainda não enviou imagens da frente ou do verso.</p>
        )}
        <div className="relative overflow-hidden rounded-xl border border-border bg-muted/40">
          <div className="ledger-grid absolute inset-0 opacity-50" />
          <div className="relative flex items-start justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">República de Angola</p>
              <p className="mt-2 truncate font-display text-base font-semibold">{fullName(row)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{statusMeta(row.tipo_documento).label}</p>
              <p className="mt-3 font-mono text-lg tracking-[0.18em] text-foreground">{row.numero_documento}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Validade</p>
              <p className="mt-1.5 font-mono text-xs">{row.data_validacao ? formatDate(row.data_validacao) : '—'}</p>
              <p className="mt-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Emissão</p>
              <p className="mt-1 font-mono text-xs">{formatDate(row.data_emissao)}</p>
            </div>
          </div>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <IdCardIcon className="size-3.5" />
          Ficheiros digitalizados anexados pelo utilizador (frente e verso) e sujeitos a verificação manual.
        </p>
      </DetailSection>

      <DetailSection title="Conferência do número na imagem">
        <p className="mb-3 text-xs text-muted-foreground">Leia o número visível na imagem e introduza-o abaixo. A aplicação compara o texto com o número declarado, ignorando espaços e sinais. Esta conferência é manual e não confirma a autenticidade do documento.</p>
        <div className="grid gap-2">
          <Label htmlFor={`kyc-number-${row.id}`}>Número lido na imagem</Label>
          <Input id={`kyc-number-${row.id}`} value={numeroLido} onChange={(event) => setNumeroLido(event.target.value)} maxLength={191} autoComplete="off" className="font-mono" />
          <div className="flex flex-wrap items-center gap-2">
            <ActionButton disabled={!numeroLido.trim()} action={() => verifyDocumentNumber({ id: row.id, numeroLido })}>
              Conferir número
            </ActionButton>
            <ActionButton variant="outline" action={() => verifyDocumentNumber({ id: row.id, numeroLido: '' })}>
              Marcar como ilegível
            </ActionButton>
            <span className="text-xs text-muted-foreground">
              {row.numero_confere === 'CONFERE' ? 'Número coincide' : row.numero_confere === 'DIVERGE' ? 'Número divergente' : row.numero_confere === 'ILEGIVEL' ? 'Imagem/número ilegível' : 'Ainda não conferido'}
            </span>
          </div>
        </div>
      </DetailSection>

      <DetailSection title="Titular">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="Nome">{fullName(row)}</DetailField>
          <DetailField label="E-mail">{row.email}</DetailField>
          <DetailField label="Telefone">{row.telefone ?? '—'}</DetailField>
          <DetailField label="Localização">
            {row.municipio ?? '—'}
            {row.provincia ? ` · ${row.provincia}` : ''}
          </DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Decisão de validação">
        {row.status === 'PENDENTE' ? (
          <div className="flex flex-wrap gap-2">
            <ActionButton
              action={() => reviewDocument({ id: row.id, status: 'VALIDADO' })}
              confirm={{
                title: 'Validar documento?',
                description: 'O documento passa a validado com a data de hoje e o utilizador é notificado.',
                confirmLabel: 'Validar',
              }}
            >
              <CheckIcon className="size-4" />
              Validar documento
            </ActionButton>
            <ActionButton
              variant="destructive"
              action={() => reviewDocument({ id: row.id, status: 'REJEITADO' })}
              confirm={{
                title: 'Rejeitar documento?',
                description: 'O utilizador é notificado para submeter um novo documento.',
                confirmLabel: 'Rejeitar',
              }}
            >
              <XIcon className="size-4" />
              Rejeitar
            </ActionButton>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Este documento já foi {statusMeta(row.status).label.toLowerCase()}
            {row.status === 'VALIDADO' ? ' e consta como verificado na plataforma.' : '.'}
          </p>
        )}
      </DetailSection>
    </>
  )
}
