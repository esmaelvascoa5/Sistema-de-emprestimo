import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { ProposalsModule, type PropostaRow } from '@/components/modules/proposals-module'

export const metadata = { title: 'Propostas' }

export default async function PropostasPage() {
  await requireAdmin()
  const propostas = await rows<PropostaRow>(sql`
    select pr.id, pr.pedido_emprestimo_id, pr.valor_oferecido + 0.0 as valor_oferecido,
           pr.taxa_juros + 0.0 as taxa_juros, pr.quantidade_parcelas,
           pr.data_primeira_prestacao as data_primeira_prestacao,
           pr.data_validade_final as data_validade_final,
           pr.periodicidade, pr.status, pr.observacao,
           pr.data_proposta as data_proposta, pr.data_expiracao as data_expiracao,
           pe.valor_solicitado + 0.0 as pedido_valor, pe.finalidade,
           pe.quantidade_parcelas as pedido_parcelas, pe.taxa_juros + 0.0 as pedido_taxa, pe.status as pedido_status,
           sol.name as solicitante_nome, sol.sobrenome as solicitante_sobrenome,
           dad.name as credor_nome, dad.sobrenome as credor_sobrenome, dad.email as credor_email
    from proposta_emprestimo pr
    join pedido_emprestimo pe on pe.id = pr.pedido_emprestimo_id
    join \`user\` dad on dad.id = pr.usuario_dador_id
    join \`user\` sol on sol.id = pe.usuario_solicitante_id
    order by (pr.status = 'PENDENTE') desc, pr.data_proposta desc
  `)

  const pendentes = propostas.filter((p) => p.status === 'PENDENTE')
  const valorPendente = pendentes.reduce((acc, p) => acc + p.valor_oferecido, 0)
  const taxaMedia =
    pendentes.length > 0 ? pendentes.reduce((acc, p) => acc + p.taxa_juros, 0) / pendentes.length : 0

  return (
    <>
      <PageHeader
        eyebrow="Operações"
        title="Propostas de credores"
        description={`${pendentes.length} propostas aguardam decisão, num total de ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(valorPendente)} Kz oferecidos (taxa média ${taxaMedia.toFixed(2)}%/mês). Aceitar uma proposta gera automaticamente o contrato e o plano de prestações.`}
      />
      <ProposalsModule rows={propostas} />
    </>
  )
}
