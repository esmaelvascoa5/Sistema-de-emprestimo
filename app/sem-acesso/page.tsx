import Link from 'next/link'
import { ShieldAlertIcon } from 'lucide-react'
import { getSession } from '@/lib/session'
import { Button } from '@/components/ui/button'
import { BrandMark } from '@/components/brand-mark'
import { SignOutButton } from '@/components/auth/sign-out-button'

export const metadata = { title: 'Sem acesso' }

export default async function SemAcessoPage() {
  const session = await getSession()
  const user = session?.user as { name?: string; email?: string; tipo?: string; status?: string } | undefined

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8">
        <BrandMark />
        <div className="mt-6 flex size-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
          <ShieldAlertIcon className="size-5" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold">Acesso não autorizado</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {user
            ? `A conta ${user.email} está autenticada, mas não tem um perfil ativo de devedor, credor ou administrador. Contacte a administração da plataforma.`
            : 'Precisa de iniciar sessão para aceder a esta área.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button nativeButton={false} render={<Link href="/entrar" />}>Ir para o início de sessão</Button>
          {user && <SignOutButton variant="outline" />}
        </div>
      </div>
    </main>
  )
}
