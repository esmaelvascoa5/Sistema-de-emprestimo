'use client'

import { createAuthClient } from 'better-auth/react'
import { twoFactorClient } from 'better-auth/client/plugins'
import { publishTabToken, readTabToken } from '@/components/auth/tab-session'

export const authClient = createAuthClient({
  plugins: [twoFactorClient({ twoFactorPage: '/entrar' })],
  fetchOptions: {
    onRequest(ctx) {
      const token = readTabToken()
      if (token) ctx.headers.set('Authorization', `Bearer ${token}`)
    },
    onSuccess(ctx) {
      const token = ctx.response.headers.get('set-auth-token')
      if (token) publishTabToken(token)
    },
  },
})

export const { signIn, useSession } = authClient

export async function signOut() {
  const token = readTabToken()
  await authClient.signOut({
    fetchOptions: {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    },
  })
  publishTabToken(null)
  if (typeof window !== 'undefined') sessionStorage.removeItem('kix_retried')
}
