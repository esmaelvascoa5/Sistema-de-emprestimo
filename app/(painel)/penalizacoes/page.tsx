import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { PenaltiesModule, type PenalizacaoRow, type PenaltyUserOption } from '@/components/modules/penalties-module'

export const metadata = { title: 'Penalizações' }

export default async function PenalizacoesPage() {
  await requireAdmin()
  const [penalizacoes, utilizadores] = await Promise.all([
    rows<PenalizacaoRow>(sql`
      select pn.id, pn.usuario_id, pn.motivo, pn.data_inicio as data_inicio,
             pn.data_fim as data_fim, pn.tipo, pn.status,
             u.name, u.sobrenome, u.email, u.status as user_status
      from penalizacao pn
      join \`user\` u on u.id = pn.usuario_id
      order by (pn.status = 'ATIVA') desc, pn.data_inicio desc
    `),
    rows<PenaltyUserOption>(sql`
      select id, name, sobrenome, email, status
      from \`user\`
      where tipo <> 'ADMIN'
      order by name, sobrenome
    `),
  ])

  const ativas = penalizacoes.filter((p) => p.status === 'ATIVA')
  const restritivas = ativas.filter((p) => p.tipo === 'SUSPENSAO' || p.tipo === 'BLOQUEIO_TEMPORARIO')

  return (
    <>
      <PageHeader
        eyebrow="Operações"
        title="Penalizações"
        description={`${ativas.length} penalizações ativas, ${restritivas.length} das quais restringem o acesso à conta. Aplique advertências, multas, suspensões ou bloqueios temporários com registo de motivo.`}
      />
      <PenaltiesModule rows={penalizacoes} users={utilizadores} />
    </>
  )
}
