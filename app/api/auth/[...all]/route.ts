import { auth } from '@/lib/auth'
import { toNextJsHandler } from 'better-auth/next-js'
import { ensureSchema } from '@/lib/db/ensure'

const handlers = toNextJsHandler(auth)

function authError(error: unknown) {
  console.error('[auth] handler error:', error)
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  return Response.json({ error: message }, { status: 500 })
}

export async function GET(request: Request) {
  try {
    await ensureSchema()
    return await handlers.GET(request)
  } catch (error) {
    return authError(error)
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema()
    return await handlers.POST(request)
  } catch (error) {
    return authError(error)
  }
}
