'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { GavelIcon, PlusIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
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
import { createPenalty, updatePenaltyStatus } from '@/app/actions/penalties'
import { PENALIZACAO_STATUS, PENALIZACAO_TIPOS, statusMeta } from '@/lib/status'
import { formatDate, fullName } from '@/lib/format'

export type PenalizacaoRow = {
  id: number
  usuario_id: string
  motivo: string
  data_inicio: string
  data_fim: string | null
  tipo: string
  status: string
  name: string
  sobrenome: string
  email: string
  user_status: string
}

export type PenaltyUserOption = {
  id: string
  name: string
  sobrenome: string
  email: string
  status: string
}

export function PenaltiesModule({
  rows,
  users,
}: {
  rows: PenalizacaoRow[]
  users: PenaltyUserOption[]
}) {
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<PenalizacaoRow>[] = [
    {
      key: 'utilizador',
      header: 'Utilizador',
      sortValue: (r) => `${r.name} ${r.sobrenome}`,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{fullName(r)}</p>
          <p className="truncate text-xs text-muted-foreground">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'tipo',
      header: 'Tipo',
      sortValue: (r) => r.tipo,
      render: (r) => <StatusBadge status={r.tipo} />,
    },
    {
      key: 'motivo',
      header: 'Motivo',
      render: (r) => <p className="max-w-[260px] truncate text-sm text-muted-foreground">{r.motivo}</p>,
    },
    {
      key: 'inicio',
      header: 'Início',
      sortValue: (r) => r.data_inicio,
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(r.data_inicio)}</span>,
    },
    {
      key: 'fim',
      header: 'Fim',
      sortValue: (r) => r.data_fim ?? '',
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{r.data_fim ? formatDate(r.data_fim) : '—'}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['name', 'sobrenome', 'email', 'motivo']}
        searchPlaceholder="Utilizador ou motivo…"
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: PENALIZACAO_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
          {
            key: 'tipo',
            label: 'Tipo',
            options: PENALIZACAO_TIPOS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.tipo === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        toolbarEnd={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <PlusIcon className="size-4" />
            Nova penalização
          </Button>
        }
        emptyTitle="Sem penalizações"
        emptyDescription="Não existem penalizações registadas para estes filtros."
      />

      <CreatePenaltyDialog open={createOpen} onOpenChange={setCreateOpen} users={users} />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? `Penalização n.º ${selected.id}` : ''}
        subtitle={selected ? `${fullName(selected)} · ${selected.email}` : undefined}
      >
        {selected && <PenaltyDetail row={selected} />}
      </DetailSheet>
    </>
  )
}

function PenaltyDetail({ row }: { row: PenalizacaoRow }) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.tipo} />
        <StatusBadge status={row.status} />
        <StatusBadge status={row.user_status} dot={false} label={`Conta: ${statusMeta(row.user_status).label}`} />
      </div>

      <DetailSection title="Detalhes">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="Utilizador">{fullName(row)}</DetailField>
          <DetailField label="E-mail">{row.email}</DetailField>
          <DetailField label="Tipo de penalização">{statusMeta(row.tipo).label}</DetailField>
          <DetailField label="Estado">{statusMeta(row.status).label}</DetailField>
          <DetailField label="Data de início">{formatDate(row.data_inicio)}</DetailField>
          <DetailField label="Data de fim">{row.data_fim ? formatDate(row.data_fim) : 'Sem termo definido'}</DetailField>
        </dl>
        <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm leading-relaxed">
          <p className="mb-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Motivo</p>
          {row.motivo}
        </div>
      </DetailSection>

      <DetailSection title="Gestão da penalização" action={<GavelIcon className="size-4 text-muted-foreground" />}>
        <div className="flex flex-wrap gap-2">
          {row.status !== 'ATIVA' && (
            <ActionButton
              variant="outline"
              size="sm"
              action={() => updatePenaltyStatus({ id: row.id, status: 'ATIVA' })}
              confirm={{
                title: 'Reativar penalização?',
                description:
                  'A penalização volta a estar ativa. Se for uma suspensão ou bloqueio, a conta do utilizador é novamente suspensa.',
                confirmLabel: 'Reativar',
              }}
            >
              Reativar
            </ActionButton>
          )}
          {row.status === 'ATIVA' && (
            <>
              <ActionButton
                size="sm"
                action={() => updatePenaltyStatus({ id: row.id, status: 'LEVANTADA' })}
                confirm={{
                  title: 'Levantar penalização?',
                  description:
                    'A penalização deixa de estar ativa. Se não existirem outras suspensões ativas, a conta do utilizador é reativada e pode voltar a iniciar sessão.',
                  confirmLabel: 'Levantar',
                }}
              >
                Levantar
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                action={() => updatePenaltyStatus({ id: row.id, status: 'EXPIRADA' })}
              >
                Marcar como expirada
              </ActionButton>
            </>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Penalizações do tipo <span className="font-medium text-foreground">suspensão</span> ou{' '}
          <span className="font-medium text-foreground">bloqueio temporário</span> suspendem automaticamente a conta e
          encerram as sessões abertas do utilizador.
        </p>
      </DetailSection>
    </>
  )
}

function CreatePenaltyDialog({
  open,
  onOpenChange,
  users,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  users: PenaltyUserOption[]
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [form, setForm] = React.useState({
    usuarioId: '',
    tipo: 'ADVERTENCIA',
    motivo: '',
    dataInicio: new Date().toISOString().slice(0, 10),
    dataFim: '',
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const res = await createPenalty(form)
    setPending(false)
    if (res.ok) {
      toast.success(res.message ?? 'Penalização registada.')
      setForm({ usuarioId: '', tipo: 'ADVERTENCIA', motivo: '', dataInicio: new Date().toISOString().slice(0, 10), dataFim: '' })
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
          <DialogTitle>Aplicar penalização</DialogTitle>
          <DialogDescription>
            Registre uma advertência, multa ou restrição à conta de um utilizador. A ação é comunicada por notificação.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="p-user">Utilizador</Label>
            <SelectNative
              id="p-user"
              value={form.usuarioId}
              onChange={(e) => setForm((f) => ({ ...f, usuarioId: e.target.value }))}
              required
            >
              <option value="">Selecionar utilizador…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} {u.sobrenome} · {u.email} ({statusMeta(u.status).label})
                </option>
              ))}
            </SelectNative>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="p-tipo">Tipo</Label>
              <SelectNative
                id="p-tipo"
                value={form.tipo}
                onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))}
              >
                {PENALIZACAO_TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {statusMeta(t).label}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="p-inicio">Data de início</Label>
              <Input
                id="p-inicio"
                type="date"
                value={form.dataInicio}
                onChange={(e) => setForm((f) => ({ ...f, dataInicio: e.target.value }))}
                required
                className="h-9 bg-background"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="p-fim">Data de fim (opcional)</Label>
            <Input
              id="p-fim"
              type="date"
              value={form.dataFim}
              onChange={(e) => setForm((f) => ({ ...f, dataFim: e.target.value }))}
              min={form.dataInicio}
              className="h-9 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="p-motivo">Motivo</Label>
            <Textarea
              id="p-motivo"
              value={form.motivo}
              onChange={(e) => setForm((f) => ({ ...f, motivo: e.target.value }))}
              rows={3}
              required
              maxLength={300}
              placeholder="Descreva o incumprimento ou comportamento que fundamenta a penalização…"
              className="bg-background"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              Aplicar penalização
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
