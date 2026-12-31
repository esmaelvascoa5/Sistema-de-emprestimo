'use client'

import { useEffect, useRef, useState } from 'react'

async function showBrowserNotice(path: string) {
  const options: NotificationOptions = { body: 'Tem uma nova notificação no ESM Credix.', icon: '/apple-icon.png', data: { path } }
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.register('/notification-display/worker.js', { scope: '/notification-display/' })
    const worker = registration.installing ?? registration.waiting
    if (worker && worker.state !== 'activated') {
      await new Promise<void>((resolve, reject) => {
        const check = () => {
          if (worker.state === 'activated') resolve()
          if (worker.state === 'redundant') reject(new Error('Worker unavailable'))
        }
        worker.addEventListener('statechange', check)
        check()
      })
    }
    await registration.showNotification('ESM Credix', options)
  } else {
    const notice = new Notification('ESM Credix', options)
    notice.onclick = () => { window.focus(); window.location.href = path; notice.close() }
  }
}

export function BrowserNotifications({ unread, path }: { unread: number; path: string }) {
  const previous = useRef(unread)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported')

  useEffect(() => {
    if (!('Notification' in window) || !window.isSecureContext) return
    setPermission(Notification.permission)
    if (Notification.permission !== 'default') return

    const ask = () => {
      try {
        if (sessionStorage.getItem('esm-notification-prompted')) return
        sessionStorage.setItem('esm-notification-prompted', '1')
      } catch { /* Storage may be unavailable. */ }
      void Notification.requestPermission().then(setPermission).catch(() => {})
    }
    window.addEventListener('click', ask, { once: true })
    return () => window.removeEventListener('click', ask)
  }, [])

  useEffect(() => {
    const increased = unread > previous.current
    previous.current = unread
    if (increased && permission === 'granted') void showBrowserNotice(path).catch(() => {})
  }, [unread, permission, path])

  return null
}
