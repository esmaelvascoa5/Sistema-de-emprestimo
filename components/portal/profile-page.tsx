import { asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { banco, contaBancaria, documento, pedidoContaBancaria, user as userTable } from '@/lib/db/schema'
import { firstRow, rows } from '@/lib/queries/raw'
import { ProfilePhoto } from '@/components/modules/profile-photo'
import type { SessionUser } from '@/lib/session'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { ProfileForms } from '@/components/modules/profile-forms'
import { OwnBankAccounts } from '@/components/portal/own-bank-accounts'
import { OwnKycUpload } from '@/components/portal/own-kyc-upload'
import { formatDate } from '@/lib/format'

export async function PortalProfilePage({
  user,
  title,
  description,
}: {
  user: SessionUser
  title: string
  description: string
}) {
  const [extra, accounts, banks, kyc, municipios, photo, requests] = await Promise.all([
    firstRow<{ municipio: string | null; provincia: string | null; municipioId: number | null; telefone2: string | null; rendimentoMensal: string | null; despesasMensais: string | null }>(sql`
      select m.nome as municipio, p.nome as provincia, u.municipio_id as municipioId,
             u.telefone2, u.rendimento_mensal as rendimentoMensal, u.despesas_mensais as despesasMensais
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
        simulada: contaBancaria.simulada,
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
    rows<{ id: number; nome: string; provincia: string }>(sql`select m.id, m.nome, p.nome as provincia from municipios m join provincias p on p.id = m.provincia_id order by p.nome, m.nome`),
    db.select({ image: userTable.image }).from(userTable).where(eq(userTable.id, user.id)).limit(1),
    db.select({ id: pedidoContaBancaria.id, banco: banco.nome, estado: pedidoContaBancaria.estado }).from(pedidoContaBancaria)
      .innerJoin(banco, eq(banco.id, pedidoContaBancaria.bancoId)).where(eq(pedidoContaBancaria.usuarioId, user.id))
      .orderBy(desc(pedidoContaBancaria.id)),
  ])

  return (
    <>
      <PageHeader eyebrow="Conta" title={title} description={description} />

      <section className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
  
        <ProfilePhoto image={photo[0]?.image ?? null} name={user.name + " " + user.sobrenome} />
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

      <OwnBankAccounts accounts={accounts} banks={banks} requests={requests} />
      {kyc[0] && (
        <OwnKycUpload
          tipoDocumento={kyc[0].tipoDocumento}
          status={kyc[0].status}
          temFrente={Boolean(kyc[0].temFrente)}
          temVerso={Boolean(kyc[0].temVerso)}
        />
      )}

      <ProfileForms
        municipios={municipios}
        profile={{
          municipioId: extra?.municipioId ?? null,
          name: user.name,
          sobrenome: user.sobrenome ?? '',
          email: user.email,
          telefone: user.telefone,
          telefone2: extra?.telefone2 ?? null,
          rendimentoMensal: extra?.rendimentoMensal ?? null,
          despesasMensais: extra?.despesasMensais ?? null,
          nif: user.nif,
        }}
      />
    </>
  )
}
