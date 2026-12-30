import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const checks: Record<string, unknown> = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    MYSQL_SSL_CA: process.env.MYSQL_SSL_CA ?? null,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? null,
    BETTER_AUTH_SECRET: Boolean(process.env.BETTER_AUTH_SECRET),
    KYC_ENCRYPTION_KEY: Boolean(process.env.KYC_ENCRYPTION_KEY),
    VERCEL_URL: process.env.VERCEL_URL ?? null,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
    NODE_ENV: process.env.NODE_ENV,
  }

  try {
    const { pool } = await import('@/lib/db')
    await pool.query('select 1 as ok')
    checks.db = 'ok'
  } catch (e) {
    checks.db = 'fail'
    checks.dbError = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  }

  try {
    const { auth } = await import('@/lib/auth')
    const res = await auth.api.getSession({ headers: new Headers() }).catch((e) => {
      throw e
    })
    checks.authApi = res ? 'ok' : 'null-session'
  } catch (e) {
    checks.authApi = 'fail'
    checks.authError = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  }

  return NextResponse.json(checks)
}
