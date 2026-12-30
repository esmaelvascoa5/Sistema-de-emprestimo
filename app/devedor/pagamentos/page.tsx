import { requireDevedor } from '@/lib/session'
import { getDevedorPagamentos } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatKz } from '@/lib/format'

export const metadata = { title: 'Pagamentos' }

export default async function DevedorPagamentosPage() {
  const me = await requireDevedor()
  const pagamentos = await getDevedorPagamentos(me.id)
  const total = pagamentos.filter((p) => p.status === 'CONFIRMADO').reduce((acc, p) => acc + p.valor, 0)

  return (
    <>
      <PageHeader
        eyebrow="Painel do devedor"
        title="Histórico de pagamentos"
        description={`${pagamentos.length} ${pagamentos.length === 1 ? 'pagamento registado' : 'pagamentos registados'} num total de ${formatKz(total)}.`}
      />

      {pagamentos.length === 0 ? (
        <EmptyState
          title="Ainda não há pagamentos"
          description="Os pagamentos que registar nas prestações dos seus contratos aparecem aqui."
        />
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Contrato</TableHead>
                <TableHead>Prestação</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Referência</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagamentos.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="text-xs whitespace-nowrap">{formatDateTime(p.data_pagamento)}</TableCell>
                  <TableCell className="font-mono text-xs">{p.numero_contrato}</TableCell>
                  <TableCell className="font-mono text-xs tabular-nums">{p.parcela ? `N.º ${p.parcela}` : '—'}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.metodo_pagamento} dot={false} />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.referencia ?? '—'}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                    {formatKz(p.valor)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}
