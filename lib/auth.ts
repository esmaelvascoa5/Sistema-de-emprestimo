import { betterAuth } from 'better-auth'
import { nextCookies } from 'better-auth/next-js'
import { bearer, genericOAuth } from 'better-auth/plugins'
import { pool, db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

// The v0 preview proxy forwards requests to the local dev server over http, so
// Better Auth's request-derived baseURL never matches the browser's https origin.
// In development, trust the exact host serving the request (same-origin check).
// The v0 preview proxy terminates TLS and forwards the request with the upstream
// host, so the browser's Origin header carries the *.v0.build preview host.
const V0_PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+\.(v0\.build|v0\.app|vusercontent\.net)$/i

function requestOrigins(request?: Request): string[] {
  if (!request) return []
  const origins = new Set<string>()
  const origin = request.headers.get('origin')?.trim()
  if (origin && V0_PREVIEW_ORIGIN.test(origin)) origins.add(origin)
  for (const header of ['x-forwarded-host', 'host']) {
    const host = request.headers.get(header)?.split(',')[0]?.trim()
    if (!host) continue
    origins.add(`https://${host}`)
    const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
    if (proto === 'http' || proto === 'https') origins.add(`${proto}://${host}`)
    if (/^(localhost|127\.|\[::1\])/i.test(host)) origins.add(`http://${host}`)
  }
  return [...origins]
}

export const auth = betterAuth({
  database: pool,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.NODE_ENV === 'development'
          ? 'http://localhost:3000'
          : process.env.V0_RUNTIME_URL),
  emailAndPassword: {
    enabled: true,
    // Public self-registration is closed: only the admin panel creates accounts.
    disableSignUp: true,
  },
  user: {
    additionalFields: {
      sobrenome: { type: 'string', required: false, defaultValue: '', input: false },
      telefone: { type: 'string', required: false, input: false },
      telefone2: { type: 'string', required: false, input: false },
      nif: { type: 'string', required: false, input: false },
      tipo: { type: 'string', required: false, defaultValue: 'UTILIZADOR', input: false },
      status: { type: 'string', required: false, defaultValue: 'PENDENTE', input: false },
      municipio_id: { type: 'number', required: false, input: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (newSession) => {
          const [found] = await db
            .select({ status: user.status, tipo: user.tipo })
            .from(user)
            .where(eq(user.id, newSession.userId))
          if (!found || found.status !== 'ATIVO') {
            return false
          }
          return { data: newSession }
        },
      },
    },
  },
  trustedOrigins:
    process.env.NODE_ENV === 'development'
      ? async (request) => [
          'http://localhost:3000',
          'https://*.v0.build',
          'https://*.v0.app',
          'https://*.vusercontent.net',
          ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
          ...(process.env.V0_DEV_APP_URL ? [process.env.V0_DEV_APP_URL] : []),
          ...(process.env.V0_BUILD_URL ? [process.env.V0_BUILD_URL] : []),
          ...(process.env.V0_SANDBOX_URL ? [process.env.V0_SANDBOX_URL] : []),
          ...requestOrigins(request),
        ]
      : process.env.NODE_ENV === 'production'
        ? [
            ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
            ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
              ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
              : []),
            ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
          ]
        : [],
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  plugins: [
    nextCookies(),
    bearer(),
    ...(process.env.KEYCLOAK_ISSUER && process.env.KEYCLOAK_CLIENT_ID && process.env.KEYCLOAK_CLIENT_SECRET
      ? [
          genericOAuth({
            config: [
              {
                providerId: 'keycloak',
                clientId: process.env.KEYCLOAK_CLIENT_ID,
                clientSecret: process.env.KEYCLOAK_CLIENT_SECRET,
                discoveryUrl: `${process.env.KEYCLOAK_ISSUER.replace(/\/$/, '')}/.well-known/openid-configuration`,
                scopes: ['openid', 'profile', 'email'],
                pkce: true,
              },
            ],
          }),
        ]
      : []),
  ],
  ...(process.env.NODE_ENV === 'development'
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: 'none' as const,
            secure: true,
          },
        },
      }
    : {}),
})
