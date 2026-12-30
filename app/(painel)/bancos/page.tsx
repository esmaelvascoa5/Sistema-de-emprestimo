import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import {
  BanksModule,
  type BancoRow,
  type BankUserOption,
  type ContaRow,
} from '@/components/modules/banks-module'

export const metadata = { title: 'Bancos e contas' }

export default async function BancosPage() {
  await requireAdmin()
  const [bancos, contas, users] = await Promise.all([
    rows<BancoRow>(sql`
      select b.id, b.nome, b.sigla, b.status,
             (select count(*) from conta_bancaria cb where cb.banco_id = b.id) + 0 as contas,
             (select count(*) from contrato_emprestimo c where c.banco_id = b.id) + 0 as contratos,
             (select coalesce(sum(c.valor_emprestimo), 0) from contrato_emprestimo c where c.banco_id = b.id) + 0.0 as volume,
             (select count(*) from banco_emprestimo be where be.banco_id = b.id) + 0 as ofertas
      from banco b
      order by (b.status = 'ATIVO') desc, b.nome
    `),
    rows<ContaRow>(sql`
      select cb.id, cb.numero_conta, cb.iban, cb.express, cb.tipo, cb.status, cb.banco_id, cb.usuario_id,
             b.nome as banco_nome, b.sigla as banco_sigla,
             concat(u.name, ' ', u.sobrenome) as titular, u.email
      from conta_bancaria cb
      join banco b on b.id = cb.banco_id
      join \`user\` u on u.id = cb.usuario_id
      order by cb.id desc
    `),
    rows<BankUserOption>(sql`
      select id, name, sobrenome, email from \`user\` order by name, sobrenome
    `),
  ])

  const ativos = bancos.filter((b) => b.status === 'ATIVO').length
  const ativas = contas.filter((c) => c.status === 'ATIVA').length

  return (
    <>
      <PageHeader
        eyebrow="Entidades"
        title="Bancos e contas"
        description={`${bancos.length} instituições registadas (${ativos} ativas) e ${contas.length} contas bancárias (${ativas} ativas) associadas aos utilizadores.`}
      />
      <BanksModule bancos={bancos} contas={contas} users={users} />
    </>
  )
}
