import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { session as sessionTable, user } from '@/lib/db/schema'
import { auth } from '@/lib/auth'

function bearerToken(h: Headers) {
  const match = (h.get('authorization') ?? '').match(/^Bearer\s+(\S+)/i)
  return match?.[1] ?? null
}

// O header `set-auth-token` do better-auth devolve o cookie de sessão assinado
// (`<token>.<assinatura>`), mas a tabela `session` guarda apenas o token bruto.
function rawSessionToken(token: string) {
  let value = token
  try {
    value = decodeURIComponent(value)
  } catch {
    // mantém o valor original se não estiver encoded
  }
  const dot = value.indexOf('.')
  return dot === -1 ? value : value.slice(0, dot)
}

export async function sessionFromHeaders(h: Headers) {
  // Browser cookies are shared across tabs; a tab must opt in with its bearer.
  if (h.get('x-tab-session') === 'anonymous') return null

  const bearer = bearerToken(h)
  if (bearer) {
    const token = rawSessionToken(bearer)
    const [found] = await db
      .select()
      .from(sessionTable)
      .where(eq(sessionTable.token, token))
    if (found && found.expiresAt.getTime() > Date.now()) {
      const [accountUser] = await db.select().from(user).where(eq(user.id, found.userId))
      if (accountUser) return { session: found, user: accountUser }
    }
    return null
  }

  // Mobile browsers opened over a local HTTP address do not support service
  // workers. In that case, use Better Auth's same-origin cookie session.
  const cookieSession = await auth.api.getSession({ headers: h })
  if (!cookieSession?.user || !cookieSession.session) return null
  return { session: cookieSession.session, user: cookieSession.user }
}
