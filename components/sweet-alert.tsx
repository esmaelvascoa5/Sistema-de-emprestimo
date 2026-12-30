'use client'

import * as React from 'react'
import { CheckCircle2Icon, InfoIcon, TriangleAlertIcon, XCircleIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type AlertKind = 'success' | 'error' | 'warning' | 'info'
type AlertPayload = { kind: AlertKind; message: string; title?: string }

const EVENT_NAME = 'esm-credix:sweet-alert'

function send(kind: AlertKind, message: string | undefined, title?: string) {
  if (typeof window === 'undefined') return
  const fallback = kind === 'success' ? 'A alteração foi guardada com sucesso.' : kind === 'error' ? 'Tente novamente ou contacte a administração.' : 'Consulte os detalhes antes de continuar.'
  window.dispatchEvent(new CustomEvent<AlertPayload>(EVENT_NAME, { detail: { kind, message: message?.trim() || fallback, title } }))
}

export const sweetAlert = {
  success: (message: string | undefined, title?: string) => send('success', message, title),
  error: (message: string | undefined, title?: string) => send('error', message, title),
  warning: (message: string | undefined, title?: string) => send('warning', message, title),
  info: (message: string | undefined, title?: string) => send('info', message, title),
}

const META: Record<AlertKind, { title: string; icon: React.ComponentType<{ className?: string }>; style: string }> = {
  success: { title: 'Operação concluída', icon: CheckCircle2Icon, style: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300' },
  error: { title: 'Não foi possível concluir', icon: XCircleIcon, style: 'border-destructive/30 bg-destructive/10 text-destructive' },
  warning: { title: 'Atenção', icon: TriangleAlertIcon, style: 'border-amber-400/30 bg-amber-400/10 text-amber-300' },
  info: { title: 'Informação', icon: InfoIcon, style: 'border-primary/30 bg-primary/10 text-primary' },
}

export function SweetAlertHost() {
  const [alert, setAlert] = React.useState<AlertPayload | null>(null)

  React.useEffect(() => {
    const handle = (event: Event) => setAlert((event as CustomEvent<AlertPayload>).detail)
    window.addEventListener(EVENT_NAME, handle)
    return () => window.removeEventListener(EVENT_NAME, handle)
  }, [])

  React.useEffect(() => {
    if (alert?.kind !== 'success') return
    const timeout = window.setTimeout(() => setAlert(null), 2600)
    return () => window.clearTimeout(timeout)
  }, [alert])

  const meta = alert ? META[alert.kind] : null
  const Icon = meta?.icon

  return (
    <Dialog open={Boolean(alert)} onOpenChange={(open) => { if (!open) setAlert(null) }}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        {alert && meta && Icon && <>
          <div className={`mx-auto flex size-14 items-center justify-center rounded-full border ${meta.style}`}>
            <Icon className="size-7" aria-hidden="true" />
          </div>
          <DialogHeader className="text-center sm:text-center">
            <DialogTitle>{alert.title ?? meta.title}</DialogTitle>
            <DialogDescription className="whitespace-pre-wrap break-words">{alert.message}</DialogDescription>
          </DialogHeader>
          {alert.kind !== 'success' && <DialogFooter className="sm:justify-center">
            <Button onClick={() => setAlert(null)} className="min-w-28">Entendi</Button>
          </DialogFooter>}
        </>}
      </DialogContent>
    </Dialog>
  )
}
