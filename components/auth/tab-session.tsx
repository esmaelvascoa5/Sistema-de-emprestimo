'use client'

import { useEffect } from 'react'

const TOKEN_KEY = 'kix_token'
const IOS_RELOAD_KEY = 'kix_ios_sw_reload'

// iOS browsers all run WebKit, which never exposes a service worker clientId
// for a tab. A tab token can therefore not be attributed to the right tab, so
// iOS relies only on the same-origin Better Auth session cookie.
export function isIOSWebKit() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

export function publishTabToken(token: string | null) {
  if (typeof window === 'undefined' || isIOSWebKit()) return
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
  if (typeof window === 'undefined' || isIOSWebKit()) return ''
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

async function dropLegacyServiceWorkers() {
  const registrations = await navigator.serviceWorker.getRegistrations()
  if (registrations.length === 0) return
  const removed = await Promise.all(registrations.map((worker) => worker.unregister().catch(() => false)))
  // A document still controlled by the old worker has to be reloaded once so
  // its requests stop going through it.
  if (removed.some(Boolean) && navigator.serviceWorker.controller) {
    let alreadyReloaded = false
    try {
      alreadyReloaded = sessionStorage.getItem(IOS_RELOAD_KEY) === '1'
      if (!alreadyReloaded) sessionStorage.setItem(IOS_RELOAD_KEY, '1')
    } catch {
      // Storage blocked: skip the reload instead of risking a loop.
      return
    }
    if (!alreadyReloaded) window.location.reload()
  }
}

export function TabSession() {
  useEffect(() => {
    let cancel = false
    async function sync() {
      if (!('serviceWorker' in navigator)) return
      if (isIOSWebKit()) {
        await dropLegacyServiceWorkers()
        return
      }

      const registered = await navigator.serviceWorker.register('/session-sw.js').catch(() => null)
      if (!registered || cancel) return
      const ready = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 4000)),
      ])
      if (!ready || cancel) return

      let token = ''
      try {
        token = sessionStorage.getItem(TOKEN_KEY) ?? ''
      } catch {
        return
      }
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
