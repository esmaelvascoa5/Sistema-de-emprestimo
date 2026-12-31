'use client'

import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { reviewIncomeDocument } from '@/app/actions/income-documents'
import { DocumentPreview } from '@/components/modules/document-preview'

type IncomeDocument = { id: number; name: string; tipo: string; pedidoId: number | null; status: string; mime: string }

export function IncomeDocuments({ rows }: { rows: IncomeDocument[] }) {
  return <section className="mt-6 rounded-xl border bg-card p-5">
    <h2 className="font-semibold">Comprovativos de trabalho e rendimento</h2>
    {rows.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Ainda não existem comprovativos.</p> :
      <ul className="mt-3 divide-y">{rows.map((row) => <li key={row.id} className="flex flex-wrap items-center gap-3 py-3">
        <div className="min-w-0 flex-1"><p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.tipo.replaceAll('_', ' ')}{row.pedidoId ? ` · Pedido ${row.pedidoId}` : ' · Registo'}</p></div>
        <StatusBadge status={row.status} />
        <a className="text-sm text-primary underline" href={`/api/admin/comprovativos/${row.id}`} target="_blank" rel="noopener noreferrer">Abrir ficheiro</a>
        {row.status === 'PENDENTE' && <>
          <ActionButton size="sm" action={() => reviewIncomeDocument({ id: row.id, status: 'VALIDADO' })}>Validar</ActionButton>
          <ActionButton size="sm" variant="outline" action={() => reviewIncomeDocument({ id: row.id, status: 'REJEITADO' })}>Rejeitar</ActionButton>
        </>}
        <DocumentPreview id={row.id} mime={row.mime} />
      </li>)}</ul>}
  </section>
}
