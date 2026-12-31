import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { ExportCsvButton } from '@/components/export-csv-button'
import { ContractsModule, type ContratoRow } from '@/components/modules/contracts-module'

export const metadata = { title: 'Contratos' }

export default async function ContratosPage() {
  await requireAdmin()
  const contratos = await rows<ContratoRow>(sql`
    select c.id, c.numero_contrato, c.valor_emprestimo + 0.0 as valor_emprestimo,
           c.data_contrato as data_contrato, c.data_vencimento as data_vencimento,
           c.status, c.pedido_emprestimo_id,
           b.sigla as banco, b.nome as banco_nome,
           sol.name, sol.sobrenome, sol.email, sol.telefone,
           cred.name as credor_nome, cred.sobrenome as credor_sobrenome,
           coalesce(co.taxa_juros, 0) + 0.0 as taxa_juros,
           coalesce(co.quantidade_parcelas, 0) as quantidade_parcelas,
           co.valor_parcela + 0.0 as valor_parcela,
           coalesce(co.periodicidade, 'MENSAL') as periodicidade,
           coalesce(co.metodo_pagamento, 'TRANSFERENCIA') as metodo_pagamento,
           coalesce(co.multa_atraso, 0) + 0.0 as multa_atraso,
           coalesce(co.taxa_atraso, 0) + 0.0 as taxa_atraso,
           pm.dias_tolerancia, pm.percentual_multa + 0.0 as percentual_multa, pm.referencia_acordo,
           pm.taxa_diaria_extensao + 0.0 as taxa_diaria_extensao,
           pm.extensao_semanal_acordada + 0 as extensao_semanal_acordada,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id) + 0 as n_parcelas,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status = 'PAGA') + 0 as pagas,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status = 'VENCIDA') + 0 as vencidas,
           (select coalesce(sum(pa.valor_pago), 0) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id) + 0.0 as pago,
           (select coalesce(sum(pa.valor_principal + pa.valor_juros), 0) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id) + 0.0 as total_devido,
           (select min(pa.data_vencimento) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status in ('PENDENTE', 'VENCIDA', 'PARCIAL')) as proximo_vencimento,
           (select count(*) from participantes_emprestimo pt where pt.contrato_emprestimo_id = c.id) + 0 as participantes
    from contrato_emprestimo c
    join \`user\` sol on sol.id = c.usuario_solicitante_id
    join \`user\` cred on cred.id = c.usuario_dinh_id
    left join banco b on b.id = c.banco_id
    left join condicoes_emprestimo co on co.id = c.condicao_emprestimo_id
    left join politica_mora pm on pm.contrato_id = c.id
    order by c.data_contrato desc
  `)

  const ativos = contratos.filter((c) => c.status === 'ATIVO')
  const emAtraso = contratos.filter((c) => c.status === 'EM_ATRASO' || c.status === 'EM_INCUMPRIMENTO')
  const capitalAtivo = ativos.reduce((acc, c) => acc + c.valor_emprestimo, 0)
  const capitalAtraso = emAtraso.reduce((acc, c) => acc + c.valor_emprestimo, 0)

  return (
    <>
      <PageHeader
        eyebrow="Operações"
        title="Contratos de crédito"
        description={`${ativos.length} contratos ativos (${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(capitalAtivo)} Kz) e ${emAtraso.length} em atraso (${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(capitalAtraso)} Kz). Abra um contrato para consultar o plano de prestações e registar pagamentos.`}
        actions={
          <ExportCsvButton
            filename="kixikila-contratos.csv"
            headers={['Contrato', 'Data', 'Devedor', 'Credor', 'Banco', 'Capital (Kz)', 'Taxa mensal (%)', 'Parcelas', 'Pagas', 'Pago (Kz)', 'Total devido (Kz)', 'Estado', 'Próximo vencimento']}
            rows={contratos.map((c) => [
              c.numero_contrato,
              c.data_contrato.slice(0, 10),
              `${c.name} ${c.sobrenome}`,
              `${c.credor_nome} ${c.credor_sobrenome}`,
              c.banco ?? '',
              c.valor_emprestimo,
              c.taxa_juros,
              c.n_parcelas,
              c.pagas,
              c.pago,
              c.total_devido,
              c.status,
              c.proximo_vencimento,
            ])}
          />
        }
      />
      <ContractsModule rows={contratos} />
    </>
  )
}
