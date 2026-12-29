import { headers } from 'next/headers'
import { sessionFromHeaders } from '@/lib/session-request'

export async function GET() {
  const session = await sessionFromHeaders(await headers())
  if (!session?.user) return Response.json({ error: 'Não autenticado.' }, { status: 401 })
  const u = session.user
  return Response.json({
    id: u.id,
    name: u.name,
    email: u.email,
    tipo: 'tipo' in u ? u.tipo : null,
    status: 'status' in u ? u.status : null,
  })
}
