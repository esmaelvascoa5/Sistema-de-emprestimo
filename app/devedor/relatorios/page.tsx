import { requireDevedor } from '@/lib/session'
import { getDevedorContratos, getDevedorPagamentos, getDevedorResumo } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { PrintReportButton } from '@/components/print-report-button'
import { StatusBadge } from '@/components/status-badge'
import { formatDate, formatDateTime, formatKz } from '@/lib/format'

export const metadata = { title: 'Os meus relatórios' }

export default async function DevedorReportsPage() {
  const me = await requireDevedor()
  const [resumo, contratos, pagamentos] = await Promise.all([
    getDevedorResumo(me.id), getDevedorContratos(me.id), getDevedorPagamentos(me.id),
  ])
  return (
    <>
      <PageHeader eyebrow="Painel do devedor" title="Os meus relatórios" description="Resumo dos seus pedidos, contratos, prestações e pagamentos confirmados." actions={<PrintReportButton />} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Contratos ativos</dt><dd className="mt-1 font-mono text-xl font-semibold">{resumo.contratos_ativos}</dd></div>
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Saldo em dívida</dt><dd className="mt-1 font-mono text-xl font-semibold">{formatKz(resumo.total_em_divida)}</dd></div>
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Pagamentos confirmados</dt><dd className="mt-1 font-mono text-xl font-semibold">{formatKz(resumo.total_pago)}</dd></div>
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Pedidos em análise</dt><dd className="mt-1 font-mono text-xl font-semibold">{resumo.pedidos_ativos}</dd></div>
      </dl>
      <section className="mt-5 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Contratos</h2>
        {contratos.length ? <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Contrato</th><th className="py-2">Estado</th><th className="py-2">Data</th><th className="py-2 text-right">Total</th><th className="py-2 text-right">Pago</th><th className="py-2 text-right">Em dívida</th></tr></thead><tbody className="divide-y">{contratos.map((c) => <tr key={c.id}><td className="py-2 font-mono">{c.numero_contrato}</td><td className="py-2"><StatusBadge status={c.status} /></td><td className="py-2">{formatDate(c.data_contrato)}</td><td className="py-2 text-right">{formatKz(c.total_devido)}</td><td className="py-2 text-right">{formatKz(c.pago)}</td><td className="py-2 text-right">{formatKz(c.total_devido - c.pago)}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-muted-foreground">Sem contratos registados.</p>}
      </section>
      <section className="mt-5 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Histórico de pagamentos</h2>
        {pagamentos.length ? <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Data</th><th className="py-2">Contrato</th><th className="py-2">Prestação</th><th className="py-2">Método</th><th className="py-2">Estado</th><th className="py-2 text-right">Valor</th></tr></thead><tbody className="divide-y">{pagamentos.map((p) => <tr key={p.id}><td className="py-2">{formatDateTime(p.data_pagamento)}</td><td className="py-2 font-mono">{p.numero_contrato}</td><td className="py-2">{p.parcela ?? '—'}</td><td className="py-2">{p.metodo_pagamento}</td><td className="py-2"><StatusBadge status={p.status} /></td><td className="py-2 text-right">{formatKz(p.valor)}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-muted-foreground">Sem pagamentos registados.</p>}
      </section>
    </>
  )
}
