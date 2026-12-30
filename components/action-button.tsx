'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Loader2Icon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string }

export function ActionButton({
  action,
  children,
  variant = 'default',
  size = 'default',
  className,
  confirm,
  disabled,
  onSuccess,
}: {
  action: () => Promise<ActionResult>
  children: React.ReactNode
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'
  size?: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg'
  className?: string
  confirm?: { title: string; description: string; confirmLabel?: string }
  disabled?: boolean
  onSuccess?: () => void
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)

  async function run() {
    if (pending) return
    setPending(true)
    try {
      const result = await action()
      if (result.ok) {
        toast.success(result.message ?? 'Operação concluída com sucesso.')
        onSuccess?.()
        router.refresh()
      } else {
        toast.error(result.error)
      }
    } catch (err) {
      console.log('[v0] Erro ao executar ação:', err)
      toast.error('Ocorreu um erro inesperado. Tente novamente.')
    } finally {
      setPending(false)
      setConfirmOpen(false)
    }
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        disabled={disabled || pending}
        onClick={() => {
          if (confirm) setConfirmOpen(true)
          else void run()
        }}
      >
        {pending && <Loader2Icon className="size-4 animate-spin" />}
        {children}
      </Button>

      {confirm && (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={pending}
                onClick={(e) => {
                  e.preventDefault()
                  void run()
                }}
              >
                <Loader2Icon className={pending ? 'size-4 animate-spin' : 'size-4 opacity-0'} aria-hidden="true" />
                {confirm.confirmLabel ?? 'Confirmar'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}
