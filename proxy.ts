import { NextResponse, type NextRequest } from 'next/server'
import { sessionFromHeaders } from '@/lib/session-request'

const isDev = process.env.NODE_ENV !== 'production'

function buildContentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    // 'unsafe-eval' and ws: are only needed by Turbopack HMR in development.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  ].join('; ')
}

function generateNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
}

export async function proxy(request: NextRequest) {
  const nonce = generateNonce()
  const csp = buildContentSecurityPolicy(nonce)

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  // Next.js reads the nonce from this request header and stamps it on its own inline scripts.
  requestHeaders.set('content-security-policy', csp)

  const { pathname } = request.nextUrl
  if (
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/auth') &&
    pathname !== '/api/cron/payment-reminders'
  ) {
    const session = await sessionFromHeaders(request.headers)
    if (!session?.user) {
      const unauthorized = NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
      unauthorized.headers.set('content-security-policy', csp)
      return unauthorized
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('content-security-policy', csp)
  return response
}

export const config = {
  matcher: [
    // Pages and API routes; static files and images are served without a nonce.
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
}
