import Link from 'next/link'
import { redirect } from 'next/navigation'
import { sql } from 'drizzle-orm'
import { ArrowLeftIcon } from 'lucide-react'
import { getSession, homeForTipo } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { BrandMark } from '@/components/brand-mark'
import { RegisterForm } from '@/components/auth/register-form'

export const metadata = { title: 'Criar conta' }

export default async function RegistarPage() {
  const session = await getSession()
  if (session?.user) {
    const u = session.user as unknown as { tipo?: string; status?: string }
    if (u.status === 'PENDENTE') redirect('/conta-pendente')
    redirect(u.status === 'BLOQUEADO' || u.status === 'SUSPENSO' ? '/sem-acesso' : homeForTipo(u.tipo))
  }

  const municipios = await rows<{ id: number; nome: string; provincia: string }>(sql`
    select m.id, m.nome, p.nome as provincia
    from municipios m
    join provincias p on p.id = m.provincia_id
    order by p.nome asc, m.nome asc
  `)

  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link href="/entrar" aria-label="Kixikila — início de sessão" className="flex items-center gap-3">
            <BrandMark />
            <div className="leading-none">
              <p className="font-display text-base font-semibold">Kixikila</p>
              <p className="mt-1 text-[11px] tracking-wide text-muted-foreground uppercase">Crédito colaborativo</p>
            </div>
          </Link>
          <Link
            href="/entrar"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" />
            Já tenho conta
          </Link>
        </div>
        <RegisterForm municipios={municipios} />
      </div>
    </main>
  )
}
