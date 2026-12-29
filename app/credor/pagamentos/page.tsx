import { sql } from 'drizzle-orm'
import { requireCredor } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { formatDateTime, formatKz } from '@/lib/format'
import { ConfirmCreditorPayment } from '@/components/portal/confirm-creditor-payment'

export const metadata = { title: 'Pagamentos recebidos' }

type ReceiptRow = {
  id: number
  valor: number
  recebido: number
  metodo: string
  referencia: string | null
  data: string
  status: string
  destino: string | null
  banco: string | null
  contrato: string
  parcela: number | null
  devedor: string
  credor_principal: string
}

export default async function CredorPagamentosPage() {
  const me = await requireCredor()
  const pagamentos = await rows<ReceiptRow>(sql`
    select pg.id, pg.valor + 0.0 as valor,
           coalesce((select sum(dp.valor_distribuido) from distribuicao_pagamento dp
             join participantes_emprestimo pt on pt.id = dp.participante_emprestimo_id
             where dp.pagamento_id = pg.id and pt.usuario_credor = ${me.id}),
             case when c.usuario_dinh_id = ${me.id}
                       and not exists (select 1 from participantes_emprestimo pt0 where pt0.contrato_emprestimo_id = c.id)
                  then case when pg.status = 'CONFIRMADO' then pg.valor else 0 end
                  else 0 end) + 0.0 as recebido,
           pg.metodo_pagamento as metodo, pg.referencia, pg.data_pagamento as data,
           pg.status, coalesce(pg.iban, pg.express) as destino, pg.banco_nome as banco,
           c.numero_contrato as contrato, pa.numero_parcelas as parcela,
           c.usuario_dinh_id as credor_principal,
           concat(u.name, ' ', u.sobrenome) as devedor
      from pagamento pg
      join contrato_emprestimo c on c.id = pg.contrato_emprestimo_id
      left join parcelas_emprestimo pa on pa.id = pg.parcela_id
      join \`user\` u on u.id = pg.usuario_solicitante_id
     where c.usuario_dinh_id = ${me.id}
        or exists (select 1 from participantes_emprestimo pt
                    where pt.contrato_emprestimo_id = c.id and pt.usuario_credor = ${me.id})
     order by pg.data_pagamento desc, pg.id desc
  `)
  const confirmados = pagamentos.filter((item) => item.status === 'CONFIRMADO')
  const pendentes = pagamentos.filter((item) => item.status === 'PENDENTE')
  const totalRecebido = confirmados.reduce((sum, item) => sum + item.recebido, 0)
  const totalPendente = pendentes.reduce((sum, item) => sum + item.valor, 0)

  return (
    <>
      <PageHeader
        eyebrow="Painel do credor"
        title="Pagamentos recebidos"
        description={`${pagamentos.length} pagamentos · ${formatKz(totalRecebido)} recebidos e distribuídos · ${formatKz(totalPendente)} aguardam confirmação.`}
      />
      {pagamentos.length === 0 ? (
        <EmptyState title="Ainda não há pagamentos" description="Os pagamentos dos seus contratos aparecerão aqui com o método e destino escolhidos pelo devedor." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3">Data</th><th className="px-4 py-3">Contrato / parcela</th>
                <th className="px-4 py-3">Devedor</th><th className="px-4 py-3">Método / destino</th>
                <th className="px-4 py-3 text-right">Valor submetido</th><th className="px-4 py-3 text-right">A minha parte</th><th className="px-4 py-3">Estado / ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pagamentos.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">{formatDateTime(item.data)}</td>
                  <td className="px-4 py-3">{item.contrato}{item.parcela ? ` · prestação ${item.parcela}` : ''}</td>
                  <td className="px-4 py-3">{item.devedor}</td>
                  <td className="px-4 py-3"><div>{item.metodo}</div><div className="font-mono text-xs text-muted-foreground">{item.destino ?? '—'}{item.banco ? ` · ${item.banco}` : ''}</div></td>
                  <td className="px-4 py-3 text-right font-mono">{formatKz(item.valor)}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatKz(item.recebido)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-2">
                      <StatusBadge status={item.status} />
                      {item.status === 'PENDENTE' && item.credor_principal === me.id && <ConfirmCreditorPayment id={item.id} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
