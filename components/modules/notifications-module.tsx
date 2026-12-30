'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { BellRingIcon, CheckCheckIcon, MailOpenIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
import { SelectNative } from '@/components/select-native'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  createNotification,
  deleteAllReadNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
} from '@/app/actions/notifications'
import { formatDateTime, fullName } from '@/lib/format'

export type NotificacaoRow = {
  id: number
  titulo: string
  mensagem: string
  lida: boolean
  data_criacao: string
}

export type NotifyUserOption = { id: string; name: string; sobrenome: string; email: string }

export function NotificationsModule({
  rows,
  users,
}: {
  rows: NotificacaoRow[]
  users: NotifyUserOption[]
}) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const [composeOpen, setComposeOpen] = React.useState(false)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const unread = rows.filter((r) => !r.lida).length
  const readCount = rows.length - unread

  const columns: Column<NotificacaoRow>[] = [
    {
      key: 'titulo',
      header: 'Notificação',
      sortValue: (r) => r.titulo,
      render: (r) => (
        <div className="flex items-start gap-3">
          <span
            className={
              r.lida
                ? 'mt-1.5 size-2 shrink-0 rounded-full bg-border'
                : 'mt-1.5 size-2 shrink-0 rounded-full bg-primary'
            }
            aria-hidden
          />
          <div className="min-w-0">
            <p className={r.lida ? 'truncate text-sm text-muted-foreground' : 'truncate text-sm font-medium'}>{r.titulo}</p>
            <p className="max-w-[420px] truncate text-xs text-muted-foreground">{r.mensagem}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'data',
      header: 'Recebida',
      sortValue: (r) => r.data_criacao,
      align: 'right',
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDateTime(r.data_criacao)}</span>,
    },
    {
      key: 'estado',
      header: 'Estado',
      sortValue: (r) => (r.lida ? 'LIDA' : 'NOVA'),
      render: (r) => <StatusBadge label={r.lida ? 'Lida' : 'Não lida'} tone={r.lida ? 'muted' : 'warn'} />,
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['titulo', 'mensagem']}
        searchPlaceholder="Procurar notificação…"
        filters={[
          {
            key: 'estado',
            label: 'Estado',
            options: [
              { value: 'naolidas', label: 'Não lidas' },
              { value: 'lidas', label: 'Lidas' },
            ],
            match: (r, v) => (v === 'lidas' ? r.lida : !r.lida),
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        toolbarEnd={
          <div className="flex flex-wrap items-center gap-1.5">
            <ActionButton size="sm" variant="ghost" action={() => markAllNotificationsRead()} disabled={unread === 0}>
              <CheckCheckIcon className="size-4" />
              Ler todas
            </ActionButton>
            <ActionButton
              size="sm"
              variant="ghost"
              action={() => deleteAllReadNotifications()}
              disabled={readCount === 0}
              confirm={{
                title: 'Eliminar notificações lidas?',
                description: `Serão removidas ${readCount} ${readCount === 1 ? 'notificação lida' : 'notificações lidas'} da sua caixa.`,
                confirmLabel: 'Eliminar',
              }}
            >
              <Trash2Icon className="size-4" />
              Limpar lidas
            </ActionButton>
            <Button size="sm" onClick={() => setComposeOpen(true)}>
              <PlusIcon className="size-4" />
              Nova
            </Button>
          </div>
        }
        emptyTitle="Caixa vazia"
        emptyDescription="Não existem notificações para mostrar."
      />

      <ComposeDialog open={composeOpen} onOpenChange={setComposeOpen} users={users} />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected?.titulo ?? ''}
        subtitle={selected ? formatDateTime(selected.data_criacao) : undefined}
      >
        {selected && (
          <>
            <div className="mb-4">
              <StatusBadge label={selected.lida ? 'Lida' : 'Não lida'} tone={selected.lida ? 'muted' : 'warn'} />
            </div>
            <DetailSection title="Mensagem">
              <p className="text-sm leading-relaxed whitespace-pre-line">{selected.mensagem}</p>
            </DetailSection>
            <DetailSection title="Ações">
              <div className="flex flex-wrap gap-2">
                {selected.lida ? (
                  <ActionButton size="sm" variant="outline" action={() => markNotificationUnread({ id: selected.id })}>
                    <MailOpenIcon className="size-4" />
                    Marcar como não lida
                  </ActionButton>
                ) : (
                  <ActionButton size="sm" variant="outline" action={() => markNotificationRead({ id: selected.id })}>
                    <CheckCheckIcon className="size-4" />
                    Marcar como lida
                  </ActionButton>
                )}
                <ActionButton
                  size="sm"
                  variant="destructive"
                  action={() => deleteNotification({ id: selected.id })}
                  confirm={{
                    title: 'Eliminar notificação?',
                    description: 'A notificação é removida definitivamente da sua caixa.',
                    confirmLabel: 'Eliminar',
                  }}
                  onSuccess={() => setSelectedId(null)}
                >
                  <Trash2Icon className="size-4" />
                  Eliminar
                </ActionButton>
              </div>
            </DetailSection>
          </>
        )}
      </DetailSheet>
    </>
  )
}

function ComposeDialog({
  open,
  onOpenChange,
  users,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  users: NotifyUserOption[]
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [form, setForm] = React.useState<{
    titulo: string
    mensagem: string
    destino: 'TODOS' | 'CREDORES' | 'DEVEDORES' | 'ADMINS' | 'UTILIZADOR'
    usuarioId: string
  }>({
    titulo: '',
    mensagem: '',
    destino: 'TODOS',
    usuarioId: '',
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const res = await createNotification(form)
    setPending(false)
    if (res.ok) {
      toast.success(res.message ?? 'Notificação enviada.')
      setForm({ titulo: '', mensagem: '', destino: 'TODOS', usuarioId: '' })
      onOpenChange(false)
      router.refresh()
    } else {
      toast.error(res.error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enviar notificação</DialogTitle>
          <DialogDescription>
            Envie um aviso para todos os utilizadores, para um grupo específico ou para um único destinatário.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="n-destino">Destinatários</Label>
            <SelectNative
              id="n-destino"
              value={form.destino}
              onChange={(e) => setForm((f) => ({ ...f, destino: e.target.value as typeof f.destino }))}
            >
              <option value="TODOS">Todos os utilizadores</option>
              <option value="CREDORES">Apenas credores</option>
              <option value="DEVEDORES">Apenas devedores</option>
              <option value="ADMINS">Apenas administradores</option>
              <option value="UTILIZADOR">Um utilizador específico…</option>
            </SelectNative>
          </div>
          {form.destino === 'UTILIZADOR' && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="n-user">Utilizador</Label>
              <SelectNative
                id="n-user"
                value={form.usuarioId}
                onChange={(e) => setForm((f) => ({ ...f, usuarioId: e.target.value }))}
                required
              >
                <option value="">Selecionar…</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {fullName(u)} · {u.email}
                  </option>
                ))}
              </SelectNative>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="n-titulo">Título</Label>
            <Input
              id="n-titulo"
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
              required
              minLength={3}
              maxLength={90}
              className="h-9 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="n-mensagem">Mensagem</Label>
            <Textarea
              id="n-mensagem"
              value={form.mensagem}
              onChange={(e) => setForm((f) => ({ ...f, mensagem: e.target.value }))}
              required
              minLength={5}
              maxLength={500}
              rows={4}
              className="bg-background"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              <BellRingIcon className="size-4" />
              Enviar notificação
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
