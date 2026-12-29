import { asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { banco, contaBancaria, documento } from '@/lib/db/schema'
import { firstRow } from '@/lib/queries/raw'
import type { SessionUser } from '@/lib/session'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { ProfileForms } from '@/components/modules/profile-forms'
import { OwnBankAccounts } from '@/components/portal/own-bank-accounts'
import { OwnKycUpload } from '@/components/portal/own-kyc-upload'
import { formatDate, initials } from '@/lib/format'

export async function PortalProfilePage({
  user,
  title,
  description,
}: {
  user: SessionUser
  title: string
  description: string
}) {
  const [extra, accounts, banks, kyc] = await Promise.all([
    firstRow<{ municipio: string | null; provincia: string | null }>(sql`
      select m.nome as municipio, p.nome as provincia
      from \`user\` u
      left join municipios m on m.id = u.municipio_id
      left join provincias p on p.id = m.provincia_id
      where u.id = ${user.id}
    `),
    db
      .select({
        id: contaBancaria.id,
        numeroConta: contaBancaria.numeroConta,
        iban: contaBancaria.iban,
        express: contaBancaria.express,
        tipo: contaBancaria.tipo,
        status: contaBancaria.status,
        banco: banco.nome,
      })
      .from(contaBancaria)
      .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
      .where(eq(contaBancaria.usuarioId, user.id))
      .orderBy(desc(contaBancaria.id)),
    db.select({ id: banco.id, nome: banco.nome }).from(banco).where(eq(banco.status, 'ATIVO')).orderBy(asc(banco.nome)),
    db
      .select({
        tipoDocumento: documento.tipoDocumento,
        status: documento.status,
        temFrente: sql<boolean>`coalesce(length(${documento.imageFront}), 0) > 0`,
        temVerso: sql<boolean>`coalesce(length(${documento.imageTras}), 0) > 0`,
      })
      .from(documento)
      .where(eq(documento.usuarioId, user.id))
      .orderBy(desc(documento.id))
      .limit(1),
  ])

  return (
    <>
      <PageHeader eyebrow="Conta" title={title} description={description} />

      <section className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 font-display text-lg font-semibold text-primary">
          {initials(user.name, user.sobrenome)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold">
            {user.name} {user.sobrenome}
          </p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={user.tipo} />
            <StatusBadge status={user.status} />
            {extra?.municipio && (
              <StatusBadge label={`${extra.municipio} · ${extra.provincia ?? 'Angola'}`} tone="neutral" dot={false} />
            )}
            <span className="text-xs text-muted-foreground">Conta criada em {formatDate(user.createdAt)}</span>
          </div>
        </div>
      </section>

      <OwnBankAccounts accounts={accounts} banks={banks} />
      {kyc[0] && (
        <OwnKycUpload
          tipoDocumento={kyc[0].tipoDocumento}
          status={kyc[0].status}
          temFrente={Boolean(kyc[0].temFrente)}
          temVerso={Boolean(kyc[0].temVerso)}
        />
      )}

      <ProfileForms
        profile={{
          name: user.name,
          sobrenome: user.sobrenome ?? '',
          email: user.email,
          telefone: user.telefone,
          nif: user.nif,
        }}
      />
    </>
  )
}
