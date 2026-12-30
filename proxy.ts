import { NextResponse, type NextRequest } from 'next/server'
import { sessionFromHeaders } from '@/lib/session-request'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (
    !pathname.startsWith('/api/') ||
    pathname.startsWith('/api/auth') ||
    pathname === '/api/debug-env' ||
    pathname === '/api/cron/payment-reminders'
  ) return NextResponse.next()
  const session = await sessionFromHeaders(request.headers)
  if (!session?.user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*'],
}
