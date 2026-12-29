import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import {
  LocationsModule,
  type MunicipioRow,
  type ProvinciaRow,
} from '@/components/modules/locations-module'

export const metadata = { title: 'Localizações' }

export default async function LocalizacoesPage() {
  await requireAdmin()
  const [provincias, municipios] = await Promise.all([
    rows<ProvinciaRow>(sql`
      select p.id, p.nome, p.sigla,
             (select count(*) from municipios m where m.provincia_id = p.id) + 0 as municipios,
             (select count(*) from \`user\` u join municipios m on m.id = u.municipio_id where m.provincia_id = p.id) + 0 as utilizadores
      from provincias p
      order by p.nome
    `),
    rows<MunicipioRow>(sql`
      select m.id, m.nome, m.provincia_id, p.nome as provincia_nome, p.sigla as provincia_sigla,
             (select count(*) from \`user\` u where u.municipio_id = m.id) + 0 as utilizadores
      from municipios m
      join provincias p on p.id = m.provincia_id
      order by p.nome, m.nome
    `),
  ])

  const totalUtilizadores = municipios.reduce((acc, m) => acc + m.utilizadores, 0)

  return (
    <>
      <PageHeader
        eyebrow="Entidades"
        title="Localizações"
        description={`${provincias.length} províncias e ${municipios.length} municípios angolanos, com ${totalUtilizadores} utilizadores localizados.`}
      />
      <LocationsModule provincias={provincias} municipios={municipios} />
    </>
  )
}
