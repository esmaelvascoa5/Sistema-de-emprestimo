import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { ExportCsvButton } from '@/components/export-csv-button'
import { RequestsModule, type PedidoRow } from '@/components/modules/requests-module'

export const metadata = { title: 'Pedidos' }

export default async function PedidosPage() {
  await requireAdmin()
  const pedidos = await rows<PedidoRow>(sql`
    select pe.id, pe.valor_solicitado + 0.0 as valor_solicitado, pe.finalidade, pe.descricao,
           pe.taxa_juros + 0.0 as taxa_juros, pe.data_solicitada as data_solicitada,
           pe.data_limite as data_limite, pe.quantidade_parcelas, pe.status,
           u.id as usuario_id, u.name, u.sobrenome, u.email, u.telefone,
           m.nome as municipio, p.nome as provincia,
           (select count(*) from proposta_emprestimo pr where pr.pedido_emprestimo_id = pe.id) + 0 as propostas,
           (select count(*) from proposta_emprestimo pr where pr.pedido_emprestimo_id = pe.id and pr.status = 'PENDENTE') + 0 as propostas_pendentes,
           (select count(*) from banco_emprestimo be where be.pedido_emprestimo_id = pe.id) + 0 as ofertas_banco,
           (select c.numero_contrato from contrato_emprestimo c where c.pedido_emprestimo_id = pe.id limit 1) as numero_contrato
    from pedido_emprestimo pe
    join \`user\` u on u.id = pe.usuario_solicitante_id
    left join municipios m on m.id = u.municipio_id
    left join provincias p on p.id = m.provincia_id
    order by pe.data_solicitada desc, pe.id desc
  `)

  const porAnalisar = pedidos.filter((p) => p.status === 'PENDENTE' || p.status === 'EM_ANALISE').length
  const totalPorAnalisar = pedidos
    .filter((p) => p.status === 'PENDENTE' || p.status === 'EM_ANALISE')
    .reduce((acc, p) => acc + p.valor_solicitado, 0)

  return (
    <>
      <PageHeader
        eyebrow="Operações"
        title="Pedidos de empréstimo"
        description={`${pedidos.length} pedidos registados · ${porAnalisar} por analisar num total de ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(totalPorAnalisar)} Kz.`}
        actions={
          <ExportCsvButton
            filename="kixikila-pedidos.csv"
            headers={['N.º', 'Requerente', 'Finalidade', 'Montante (Kz)', 'Taxa mensal (%)', 'Prestações', 'Estado', 'Data', 'Data-limite', 'Município', 'Província']}
            rows={pedidos.map((p) => [
              p.id,
              `${p.name} ${p.sobrenome}`,
              p.finalidade,
              p.valor_solicitado,
              p.taxa_juros,
              p.quantidade_parcelas,
              p.status,
              p.data_solicitada,
              p.data_limite,
              p.municipio,
              p.provincia,
            ])}
          />
        }
      />
      <RequestsModule rows={pedidos} />
    </>
  )
}
