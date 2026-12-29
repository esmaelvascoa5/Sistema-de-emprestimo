import { redirect } from 'next/navigation'
import { getSession, homeForTipo } from '@/lib/session'

export default async function Home() {
  const session = await getSession()
  if (!session?.user) redirect('/entrar')
  const u = session.user as unknown as { tipo?: string; status?: string }
  if (u.status === 'BLOQUEADO' || u.status === 'SUSPENSO') redirect('/sem-acesso')
  if (u.status === 'PENDENTE') redirect('/conta-pendente')
  redirect(homeForTipo(u.tipo))
}
