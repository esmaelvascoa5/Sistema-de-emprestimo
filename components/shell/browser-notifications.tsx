'use client'

import { useEffect, useRef, useState } from 'react'
import { BellIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

async function showBrowserNotice(path: string) {
  const options: NotificationOptions = { body: 'Tem uma nova notificação no ESM Credix.', icon: '/apple-icon.png', data: { path } }
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.register('/notification-display/worker.js', { scope: '/notification-display/' })
    const worker = registration.installing ?? registration.waiting
    if (worker && worker.state !== 'activated') {
      await new Promise<void>((resolve, reject) => {
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated') resolve()
          if (worker.state === 'redundant') reject(new Error('Worker unavailable'))
        })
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
  const [message, setMessage] = useState('')

  useEffect(() => {
    setPermission('Notification' in window && window.isSecureContext ? Notification.permission : 'unsupported')
  }, [])

  useEffect(() => {
    const increased = unread > previous.current
    previous.current = unread
    if (increased && permission === 'granted') {
      void showBrowserNotice(path).catch(() => setMessage('Não foi possível mostrar o aviso do navegador.'))
    }
  }, [unread, permission, path])

  async function enable() {
    if (!('Notification' in window) || !window.isSecureContext) {
      setMessage('Os avisos do navegador requerem HTTPS e um navegador compatível.')
      return
    }
    if (Notification.permission === 'denied') {
      setMessage('Permita as notificações nas definições deste site no navegador.')
      return
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      setMessage(result === 'granted' ? 'Avisos ativados enquanto o painel estiver aberto.' : 'Permissão não concedida.')
    } catch { setMessage('Este navegador não disponibiliza avisos para esta página.') }
  }

  return <div className="relative">
    <Button type="button" variant="ghost" size="sm" onClick={() => void enable()} aria-label="Ativar avisos do navegador" title="Ativar avisos do navegador">
      <BellIcon className="size-4" />
      <span className="hidden sm:inline">{permission === 'granted' ? 'Avisos ativos' : 'Ativar avisos'}</span>
    </Button>
    {message && <div role="status" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border bg-card p-3 text-xs shadow-lg">
      {message} <button type="button" className="ml-1 underline" onClick={() => setMessage('')}>Fechar</button>
    </div>}
  </div>
}
