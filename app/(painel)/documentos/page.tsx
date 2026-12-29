import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { DocumentsModule, type DocumentoRow } from '@/components/modules/documents-module'

export const metadata = { title: 'Documentos' }

export default async function DocumentosPage() {
  await requireAdmin()
  const documentos = await rows<DocumentoRow>(sql`
    select d.id, d.usuario_id, d.tipo_documento, d.numero_documento,
           d.data_emissao as data_emissao, d.data_validacao as data_validacao, d.status,
           d.numero_lido, d.numero_confere,
           (d.image_front is not null and length(d.image_front) > 0) as tem_frente,
           (d.image_tras is not null and length(d.image_tras) > 0) as tem_verso,
           u.name, u.sobrenome, u.email, u.telefone,
           m.nome as municipio, p.nome as provincia
    from documento d
    join \`user\` u on u.id = d.usuario_id
    left join municipios m on m.id = u.municipio_id
    left join provincias p on p.id = m.provincia_id
    order by (d.status = 'PENDENTE') desc, d.data_emissao desc
  `)

  const pendentes = documentos.filter((d) => d.status === 'PENDENTE').length
  const validados = documentos.filter((d) => d.status === 'VALIDADO').length
  const rejeitados = documentos.filter((d) => d.status === 'REJEITADO').length

  return (
    <>
      <PageHeader
        eyebrow="Entidades"
        title="Documentos de identificação"
        description={`${documentos.length} documentos submetidos · ${validados} validados, ${pendentes} pendentes e ${rejeitados} rejeitados. A validação é feita manualmente pelos serviços administrativos.`}
      />
      <DocumentsModule rows={documentos} />
    </>
  )
}
