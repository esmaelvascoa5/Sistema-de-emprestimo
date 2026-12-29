import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { sessionFromHeaders } from '@/lib/session-request'

export type AdminUser = {
  id: string
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  nif: string | null
  tipo: string
  status: string
  municipio_id: number | null
  createdAt: Date
}

export type SessionUser = AdminUser

export function homeForTipo(tipo?: string | null) {
  if (tipo === 'ADMIN') return '/painel'
  if (tipo === 'DEVEDOR') return '/devedor'
  if (tipo === 'CREDOR') return '/credor'
  return '/sem-acesso'
}

export const getSession = cache(async () => {
  return sessionFromHeaders(await headers())
})

async function requireActiveUser(): Promise<SessionUser> {
  const session = await getSession()
  if (!session?.user) redirect('/entrar')
  const u = session.user as unknown as SessionUser
  if (u.status === 'BLOQUEADO' || u.status === 'SUSPENSO') redirect('/sem-acesso')
  if (u.status === 'PENDENTE') redirect('/conta-pendente')
  if (u.status !== 'ATIVO') redirect('/sem-acesso')
  return u
}

async function requireTipo(tipo: 'ADMIN' | 'DEVEDOR' | 'CREDOR'): Promise<SessionUser> {
  const u = await requireActiveUser()
  if (u.tipo !== tipo) redirect(homeForTipo(u.tipo))
  return u
}

export const requireUser = requireActiveUser
export const requireAdmin = () => requireTipo('ADMIN')
export const requireDevedor = () => requireTipo('DEVEDOR')
export const requireCredor = () => requireTipo('CREDOR')
