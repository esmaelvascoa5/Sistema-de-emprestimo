import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { ExportCsvButton } from '@/components/export-csv-button'
import { PaymentsModule, type PagamentoRow } from '@/components/modules/payments-module'

export const metadata = { title: 'Pagamentos' }

export default async function PagamentosPage() {
  await requireAdmin()
  const pagamentos = await rows<PagamentoRow>(sql`
    select pg.id, pg.valor + 0.0 as valor, pg.metodo_pagamento, pg.referencia,
           pg.data_pagamento as data_pagamento, pg.status,
           c.id as contrato_id, c.numero_contrato,
           pa.numero_parcelas,
           u.name, u.sobrenome, u.email,
           (select coalesce(sum(dp.valor_distribuido), 0) from distribuicao_pagamento dp where dp.pagamento_id = pg.id) + 0.0 as distribuido,
           (select count(*) from distribuicao_pagamento dp where dp.pagamento_id = pg.id) + 0 as n_distribuicoes
    from pagamento pg
    join contrato_emprestimo c on c.id = pg.contrato_emprestimo_id
    left join parcelas_emprestimo pa on pa.id = pg.parcela_id
    join \`user\` u on u.id = pg.usuario_solicitante_id
    order by (pg.status = 'PENDENTE') desc, pg.data_pagamento desc
  `)

  const pendentes = pagamentos.filter((p) => p.status === 'PENDENTE')
  const valorPendente = pendentes.reduce((acc, p) => acc + p.valor, 0)
  const confirmados = pagamentos.filter((p) => p.status === 'CONFIRMADO')
  const totalConfirmado = confirmados.reduce((acc, p) => acc + p.valor, 0)

  return (
    <>
      <PageHeader
        eyebrow="Operações"
        title="Pagamentos e reembolsos"
        description={`${pendentes.length} pagamentos aguardam confirmação (${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(valorPendente)} Kz). ${confirmados.length} pagamentos confirmados totalizam ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(totalConfirmado)} Kz reembolsados.`}
        actions={
          <ExportCsvButton
            filename="kixikila-pagamentos.csv"
            headers={['N.º', 'Data', 'Contrato', 'Parcela', 'Devedor', 'Valor (Kz)', 'Método', 'Referência', 'Estado', 'Distribuído (Kz)']}
            rows={pagamentos.map((p) => [
              p.id,
              p.data_pagamento.slice(0, 16).replace('T', ' '),
              p.numero_contrato,
              p.numero_parcelas,
              `${p.name} ${p.sobrenome}`,
              p.valor,
              p.metodo_pagamento,
              p.referencia,
              p.status,
              p.distribuido,
            ])}
          />
        }
      />
      <PaymentsModule rows={pagamentos} />
    </>
  )
}
