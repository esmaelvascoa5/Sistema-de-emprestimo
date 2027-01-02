import { auth } from '@/lib/auth'
import { toNextJsHandler } from 'better-auth/next-js'
import { ensureSchema } from '@/lib/db/ensure'
import { authErrorLocation } from '@/lib/auth-error-redirect'

const handlers = toNextJsHandler(auth)

const AUTH_ERROR_PATH = '/api/auth/error'

// Better Auth's built-in /error page redirects to `/` and drops the message, so
// old links and any leftover error redirects go straight to the login form.
function authErrorRedirect(request: Request) {
  const location = authErrorLocation(new URL(request.url).searchParams.get('error'))
  return new Response(null, { status: 302, headers: { Location: location } })
}

function authError(error: unknown) {
  console.error('[auth] handler error:', error)
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  return Response.json({ error: message }, { status: 500 })
}

export async function GET(request: Request) {
  if (new URL(request.url).pathname.replace(/\/+$/, '') === AUTH_ERROR_PATH) {
    return authErrorRedirect(request)
  }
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
