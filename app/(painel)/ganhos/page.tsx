import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { formatDateTime, formatKz } from '@/lib/format'

type CommissionRow = { pagamento_id: number; contrato: string; data: Date | string; percentual: number; valor_bruto: number; valor_comissao: number; valor_credores: number }

export const metadata = { title: 'Ganhos da plataforma' }

export default async function GanhosPage() {
  await requireAdmin()
  const ledger = await rows<CommissionRow>(sql`
    select rp.pagamento_id, c.numero_contrato as contrato, rp.criado_em as data,
           rp.percentual + 0.0 as percentual, rp.valor_bruto + 0.0 as valor_bruto,
           rp.valor_comissao + 0.0 as valor_comissao, rp.valor_credores + 0.0 as valor_credores
    from receita_plataforma rp
    join contrato_emprestimo c on c.id = rp.contrato_id
    order by rp.criado_em desc, rp.id desc
  `)
  const total = ledger.reduce((sum, row) => sum + row.valor_comissao, 0)
  const month = new Date().toISOString().slice(0, 7)
  const monthly = ledger.filter((row) => new Date(row.data).toISOString().slice(0, 7) === month).reduce((sum, row) => sum + row.valor_comissao, 0)
  return <>
    <PageHeader eyebrow="Administração" title="Ganhos da plataforma" description="Comissão retida em pagamentos confirmados; cada linha mostra o pagamento, contrato e valor distribuído aos credores." />
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      <section className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Comissões acumuladas</p><p className="mt-1 font-display text-2xl font-semibold">{formatKz(total)}</p></section>
      <section className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Comissões este mês</p><p className="mt-1 font-display text-2xl font-semibold">{formatKz(monthly)}</p></section>
    </div>
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-3">Pagamento</th><th className="p-3">Contrato</th><th className="p-3">Data</th><th className="p-3 text-right">Bruto</th><th className="p-3 text-right">Taxa</th><th className="p-3 text-right">Ganho</th><th className="p-3 text-right">Credores recebem</th></tr></thead>
        <tbody className="divide-y">{ledger.map((row) => <tr key={row.pagamento_id}><td className="p-3">{String(row.pagamento_id).padStart(4, '0')}</td><td className="p-3 font-mono">{row.contrato}</td><td className="p-3">{formatDateTime(row.data)}</td><td className="p-3 text-right">{formatKz(row.valor_bruto)}</td><td className="p-3 text-right">{row.percentual}%</td><td className="p-3 text-right font-medium">{formatKz(row.valor_comissao)}</td><td className="p-3 text-right">{formatKz(row.valor_credores)}</td></tr>)}</tbody>
      </table>
      {ledger.length === 0 && <p className="p-6 text-sm text-muted-foreground">Ainda não há comissões. Serão registadas quando pagamentos forem confirmados.</p>}
    </div>
  </>
}
