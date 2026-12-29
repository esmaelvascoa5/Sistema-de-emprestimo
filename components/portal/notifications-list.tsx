'use client'

import * as React from 'react'
import { BellIcon, CheckCheckIcon, CheckIcon, Trash2Icon } from 'lucide-react'
import { ActionButton } from '@/components/action-button'
import { EmptyState } from '@/components/empty-state'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  deleteOwnNotification,
  markAllOwnNotificationsRead,
  markOwnNotificationRead,
  markOwnNotificationUnread,
} from '@/app/actions/portal'
import { formatDateTime } from '@/lib/format'
import type { NotificacaoPortal } from '@/lib/queries/portal'

export function PortalNotifications({ items }: { items: NotificacaoPortal[] }) {
  const [filter, setFilter] = React.useState<'todas' | 'nao-lidas'>('todas')
  const unread = items.filter((n) => !n.lida).length
  const visible = filter === 'nao-lidas' ? items.filter((n) => !n.lida) : items

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
          <Button
            size="xs"
            variant={filter === 'todas' ? 'default' : 'ghost'}
            onClick={() => setFilter('todas')}
            aria-pressed={filter === 'todas'}
          >
            Todas ({items.length})
          </Button>
          <Button
            size="xs"
            variant={filter === 'nao-lidas' ? 'default' : 'ghost'}
            onClick={() => setFilter('nao-lidas')}
            aria-pressed={filter === 'nao-lidas'}
          >
            Por ler ({unread})
          </Button>
        </div>
        {unread > 0 && (
          <ActionButton
            variant="outline"
            size="sm"
            action={() => markAllOwnNotificationsRead()}
            disabled={unread === 0}
          >
            <CheckCheckIcon className="size-4" />
            Marcar todas como lidas
          </ActionButton>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={filter === 'nao-lidas' ? 'Sem notificações por ler' : 'Sem notificações'}
          description="As atualizações sobre pedidos, propostas, contratos e pagamentos aparecem aqui."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((n) => (
            <li
              key={n.id}
              className={cn(
                'rounded-xl border p-4 transition-colors',
                n.lida ? 'border-border bg-card' : 'border-primary/35 bg-primary/5',
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border',
                    n.lida
                      ? 'border-border bg-muted text-muted-foreground'
                      : 'border-primary/30 bg-primary/10 text-primary',
                  )}
                >
                  <BellIcon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="text-sm font-semibold">{n.titulo}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{formatDateTime(n.data_criacao)}</p>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{n.mensagem}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {n.lida ? (
                      <ActionButton
                        size="xs"
                        variant="outline"
                        action={() => markOwnNotificationUnread({ id: n.id })}
                      >
                        Marcar como não lida
                      </ActionButton>
                    ) : (
                      <ActionButton size="xs" variant="outline" action={() => markOwnNotificationRead({ id: n.id })}>
                        <CheckIcon className="size-3.5" />
                        Marcar como lida
                      </ActionButton>
                    )}
                    <ActionButton
                      size="xs"
                      variant="ghost"
                      action={() => deleteOwnNotification({ id: n.id })}
                      confirm={{
                        title: 'Eliminar notificação?',
                        description: 'Esta ação remove a notificação da sua lista.',
                        confirmLabel: 'Eliminar',
                      }}
                    >
                      <Trash2Icon className="size-3.5" />
                      Eliminar
                    </ActionButton>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
