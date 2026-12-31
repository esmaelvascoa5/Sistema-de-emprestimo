import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { firstRow, rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { ProfileForms } from '@/components/modules/profile-forms'
import { ProfilePhoto } from '@/components/modules/profile-photo'
import { formatDate } from '@/lib/format'

export const metadata = { title: 'O meu perfil' }

export default async function PerfilPage() {
  const admin = await requireAdmin()
  const municipios = await rows<{ id: number; nome: string; provincia: string }>(sql`
    select m.id, m.nome, p.nome as provincia from municipios m
    join provincias p on p.id = m.provincia_id order by p.nome, m.nome
  `)
  const extra = await firstRow<{ municipio: string | null; provincia: string | null; image: string | null; telefone2: string | null; rendimentoMensal: string | null; despesasMensais: string | null }>(sql`
    select m.nome as municipio, p.nome as provincia, u.image, u.telefone2,
           u.rendimento_mensal as rendimentoMensal, u.despesas_mensais as despesasMensais
    from \`user\` u
    left join municipios m on m.id = u.municipio_id
    left join provincias p on p.id = m.provincia_id
    where u.id = ${admin.id}
  `)

  return (
    <>
      <PageHeader eyebrow="Conta" title="O meu perfil" description="Gerir os seus dados de administrador e as credenciais de acesso à Central de Operações." />

      <section className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
  
        <ProfilePhoto image={extra?.image ?? null} name={admin.name + " " + admin.sobrenome} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold">
            {admin.name} {admin.sobrenome}
          </p>
          <p className="text-sm text-muted-foreground">{admin.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={admin.tipo} />
            <StatusBadge status={admin.status} />
            {extra?.municipio && (
              <StatusBadge label={`${extra.municipio} · ${extra.provincia ?? 'Angola'}`} tone="neutral" dot={false} />
            )}
            <span className="text-xs text-muted-foreground">Administrador desde {formatDate(admin.createdAt)}</span>
          </div>
        </div>
      </section>

      <ProfileForms
        municipios={municipios}
        profile={{
          municipioId: admin.municipio_id,
          name: admin.name,
          sobrenome: admin.sobrenome ?? '',
          email: admin.email,
          telefone: admin.telefone,
          telefone2: extra?.telefone2 ?? null,
          rendimentoMensal: extra?.rendimentoMensal ?? null,
          despesasMensais: extra?.despesasMensais ?? null,
          nif: admin.nif,
        }}
      />
    </>
  )
}
