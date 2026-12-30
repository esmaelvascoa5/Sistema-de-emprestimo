'use client'

import { useEffect } from 'react'

const TOKEN_KEY = 'kix_token'

export function publishTabToken(token: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Cookie-backed sessions remain available when browser storage is blocked.
  }
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'SET_TOKEN', token: token ?? '' })
  } catch {
    // Service workers are unavailable on some mobile HTTP origins.
  }
}

export function readTabToken() {
  if (typeof window === 'undefined') return ''
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export function TabSession() {
  useEffect(() => {
    let cancel = false
    async function sync() {
      if (!('serviceWorker' in navigator)) return
      await navigator.serviceWorker.register('/session-sw.js')
      await navigator.serviceWorker.ready
      if (cancel) return

      let token = sessionStorage.getItem(TOKEN_KEY)
      if (!token || cancel) return
      navigator.serviceWorker.controller?.postMessage({ type: 'SET_TOKEN', token })

      const domUser = document.documentElement.dataset.user ?? ''
      const sessionRes = await fetch('/api/auth/get-session', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      const session = sessionRes.ok ? ((await sessionRes.json()) as { user?: { id?: string } }) : null
      const id = session?.user?.id ?? ''
      if (!id) {
        sessionStorage.removeItem(TOKEN_KEY)
        return
      }
      if (id !== domUser) {
        if (sessionStorage.getItem('kix_retried') === id) return
        sessionStorage.setItem('kix_retried', id)
        await new Promise((resolve) => setTimeout(resolve, 80))
        if (!cancel) window.location.reload()
      } else {
        sessionStorage.removeItem('kix_retried')
      }
    }
    void sync().catch(() => {
      // The app can continue using its same-origin authentication cookie.
    })
    return () => {
      cancel = true
    }
  }, [])
  return null
}
