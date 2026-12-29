import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { ExportCsvButton } from '@/components/export-csv-button'
import { UsersModule, type KycDocument, type MunicipioOption, type UserRow } from '@/components/modules/users-module'

export const metadata = { title: 'Utilizadores' }

export default async function UtilizadoresPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  await requireAdmin()
  const { q } = await searchParams

  const [utilizadores, municipios, documentos] = await Promise.all([
    rows<UserRow>(sql`
      select u.id, u.name, u.sobrenome, u.email, u.telefone, u.nif, u.tipo, u.status,
             u.\`createdAt\` as criado_em, u.municipio_id,
             m.nome as municipio, p.nome as provincia,
             (select count(*) from pedido_emprestimo pe where pe.usuario_solicitante_id = u.id) + 0 as pedidos,
             (select count(*) from contrato_emprestimo c where c.usuario_solicitante_id = u.id) + 0 as contratos,
             (select coalesce(sum(c.valor_emprestimo), 0) from contrato_emprestimo c where c.usuario_solicitante_id = u.id) + 0.0 as volume,
             (select count(*) from documento d where d.usuario_id = u.id) + 0 as documentos,
             (select count(*) from documento d where d.usuario_id = u.id and d.status = 'PENDENTE') + 0 as documentos_pendentes,
             (select count(*) from documento d where d.usuario_id = u.id and d.status = 'VALIDADO') + 0 as documentos_validados,
             (select count(*) from penalizacao pn where pn.usuario_id = u.id and pn.status = 'ATIVA') + 0 as penalizacoes_ativas,
             (select count(*) from conta_bancaria cb where cb.usuario_id = u.id) + 0 as contas
      from \`user\` u
      left join municipios m on m.id = u.municipio_id
      left join provincias p on p.id = m.provincia_id
      order by u.\`createdAt\` desc
    `),
    rows<MunicipioOption>(sql`
      select m.id, m.nome, p.nome as provincia
      from municipios m join provincias p on p.id = m.provincia_id
      order by p.nome, m.nome
    `),
    rows<KycDocument>(sql`
      select d.id, d.usuario_id, d.tipo_documento, d.numero_documento,
             d.data_emissao, d.status,
             (d.image_front is not null and length(d.image_front) > 0) as tem_frente,
             (d.image_tras is not null and length(d.image_tras) > 0) as tem_verso
      from documento d
      order by d.id desc
    `),
  ])

  const ativos = utilizadores.filter((u) => u.status === 'ATIVO').length
  const pendentes = utilizadores.filter((u) => u.status === 'PENDENTE').length
  const bloqueados = utilizadores.filter((u) => u.status === 'BLOQUEADO' || u.status === 'SUSPENSO').length

  return (
    <>
      <PageHeader
        eyebrow="Entidades"
        title="Utilizadores"
        description={`${utilizadores.length} contas registadas — ${ativos} ativas, ${pendentes} pendentes e ${bloqueados} bloqueadas ou suspensas.`}
        actions={
          <ExportCsvButton
            filename="kixikila-utilizadores.csv"
            headers={['Nome', 'E-mail', 'Telefone', 'NIF', 'Perfil', 'Estado', 'Município', 'Província', 'Pedidos', 'Contratos', 'Volume (Kz)', 'Registo']}
            rows={utilizadores.map((u) => [
              `${u.name} ${u.sobrenome}`,
              u.email,
              u.telefone,
              u.nif,
              u.tipo,
              u.status,
              u.municipio,
              u.provincia,
              u.pedidos,
              u.contratos,
              u.volume,
              u.criado_em.slice(0, 10),
            ])}
          />
        }
      />
      <UsersModule rows={utilizadores} municipios={municipios} documentos={documentos} initialSearch={q ?? ''} />
    </>
  )
}
