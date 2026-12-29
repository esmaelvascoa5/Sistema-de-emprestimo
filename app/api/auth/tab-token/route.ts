import { headers } from 'next/headers'

export async function GET() {
  const h = await headers()
  const authorization = h.get('authorization') ?? ''
  if (/^Bearer\s+\S+/i.test(authorization)) {
    const { sessionFromHeaders } = await import('@/lib/session-request')
    const current = await sessionFromHeaders(h)
    const token = authorization.replace(/^Bearer\s+/i, '')
    return Response.json({ token: current?.user ? token : null })
  }
  return Response.json({ token: null })
}
