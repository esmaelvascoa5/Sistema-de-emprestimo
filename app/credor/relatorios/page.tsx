import { sql } from 'drizzle-orm'
import { requireCredor } from '@/lib/session'
import { getCredorContratos, getCredorResumo } from '@/lib/queries/portal'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { PrintReportButton } from '@/components/print-report-button'
import { StatusBadge } from '@/components/status-badge'
import { formatDate, formatDateTime, formatKz, formatPercent } from '@/lib/format'

export const metadata = { title: 'Os meus relatórios' }

type CredorPaymentRow = { id: number; contrato: string; parcela: number | null; data: string; metodo: string; status: string; valor: number; distribuido: number }

export default async function CredorReportsPage() {
  const me = await requireCredor()
  const [resumo, contratos, pagamentos] = await Promise.all([
    getCredorResumo(me.id), getCredorContratos(me.id), rows<CredorPaymentRow>(sql`
      select pg.id, c.numero_contrato as contrato, pa.numero_parcelas as parcela,
             pg.data_pagamento as data, pg.metodo_pagamento as metodo, pg.status,
             pg.valor + 0.0 as valor,
             coalesce((select sum(dp.valor_distribuido) from distribuicao_pagamento dp
               where dp.pagamento_id = pg.id and dp.participante_emprestimo_id in
                 (select pt.id from participantes_emprestimo pt where pt.usuario_credor = ${me.id})), 0) + 0.0 as distribuido
        from pagamento pg
        join contrato_emprestimo c on c.id = pg.contrato_emprestimo_id
        left join parcelas_emprestimo pa on pa.id = pg.parcela_id
       where c.usuario_dinh_id = ${me.id}
          or exists (select 1 from participantes_emprestimo pt where pt.contrato_emprestimo_id = c.id and pt.usuario_credor = ${me.id})
       order by pg.data_pagamento desc, pg.id desc
    `),
  ])
  return (
    <>
      <PageHeader eyebrow="Painel do credor" title="Os meus relatórios" description="Resumo dos seus investimentos, contratos e pagamentos distribuídos." actions={<PrintReportButton />} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Contratos ativos</dt><dd className="mt-1 font-mono text-xl font-semibold">{resumo.contratos_ativos}</dd></div>
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Capital investido</dt><dd className="mt-1 font-mono text-xl font-semibold">{formatKz(resumo.total_investido)}</dd></div>
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">A receber</dt><dd className="mt-1 font-mono text-xl font-semibold">{formatKz(resumo.total_a_receber)}</dd></div>
        <div className="rounded-xl border border-border bg-card p-4"><dt className="text-xs text-muted-foreground">Recebido</dt><dd className="mt-1 font-mono text-xl font-semibold">{formatKz(resumo.total_recebido)}</dd></div>
      </dl>
      <section className="mt-5 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Investimentos por contrato</h2>
        {contratos.length ? <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Contrato</th><th className="py-2">Devedor</th><th className="py-2">Estado</th><th className="py-2 text-right">Participação</th><th className="py-2 text-right">Investido</th><th className="py-2 text-right">A receber</th><th className="py-2 text-right">Recebido</th><th className="py-2">Data</th></tr></thead><tbody className="divide-y">{contratos.map((c) => <tr key={c.id}><td className="py-2 font-mono">{c.numero_contrato}</td><td className="py-2">{c.devedor_nome} {c.devedor_sobrenome}</td><td className="py-2"><StatusBadge status={c.status} /></td><td className="py-2 text-right">{formatPercent(c.meu_percentual, 0)}</td><td className="py-2 text-right">{formatKz(c.meu_contribuido)}</td><td className="py-2 text-right">{formatKz(c.meu_receber)}</td><td className="py-2 text-right">{formatKz(c.meu_recebido)}</td><td className="py-2">{formatDate(c.data_contrato)}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-muted-foreground">Sem contratos financiados.</p>}
      </section>
      <section className="mt-5 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Pagamentos dos contratos</h2>
        {pagamentos.length ? <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Data</th><th className="py-2">Contrato</th><th className="py-2">Prestação</th><th className="py-2">Método</th><th className="py-2">Estado</th><th className="py-2 text-right">Pago</th><th className="py-2 text-right">A minha parte</th></tr></thead><tbody className="divide-y">{pagamentos.map((p) => <tr key={p.id}><td className="py-2">{formatDateTime(p.data)}</td><td className="py-2 font-mono">{p.contrato}</td><td className="py-2">{p.parcela ?? '—'}</td><td className="py-2">{p.metodo}</td><td className="py-2"><StatusBadge status={p.status} /></td><td className="py-2 text-right">{formatKz(p.valor)}</td><td className="py-2 text-right">{formatKz(p.distribuido)}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-muted-foreground">Sem pagamentos registados.</p>}
      </section>
    </>
  )
}
