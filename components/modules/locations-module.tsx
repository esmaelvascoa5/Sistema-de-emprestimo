'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { MapPinIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { DataTable, type Column } from '@/components/data-table'
import { ActionButton } from '@/components/action-button'
import { SelectNative } from '@/components/select-native'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  createMunicipio,
  createProvincia,
  deleteMunicipio,
  deleteProvincia,
  updateMunicipio,
  updateProvincia,
} from '@/app/actions/locations'

export type ProvinciaRow = {
  id: number
  nome: string
  sigla: string | null
  municipios: number
  utilizadores: number
}

export type MunicipioRow = {
  id: number
  nome: string
  provincia_id: number
  provincia_nome: string
  provincia_sigla: string | null
  utilizadores: number
}

export function LocationsModule({
  provincias,
  municipios,
}: {
  provincias: ProvinciaRow[]
  municipios: MunicipioRow[]
}) {
  const router = useRouter()
  const [provDialog, setProvDialog] = React.useState<{ open: boolean; editing: ProvinciaRow | null }>({
    open: false,
    editing: null,
  })
  const [munDialog, setMunDialog] = React.useState<{ open: boolean; editing: MunicipioRow | null }>({
    open: false,
    editing: null,
  })
  const [pending, setPending] = React.useState(false)
  const [provForm, setProvForm] = React.useState({ nome: '', sigla: '' })
  const [munForm, setMunForm] = React.useState({ provinciaId: '', nome: '' })

  React.useEffect(() => {
    if (provDialog.open) {
      setProvForm({ nome: provDialog.editing?.nome ?? '', sigla: provDialog.editing?.sigla ?? '' })
    }
  }, [provDialog])

  React.useEffect(() => {
    if (munDialog.open) {
      setMunForm({
        provinciaId: String(munDialog.editing?.provincia_id ?? provincias[0]?.id ?? ''),
        nome: munDialog.editing?.nome ?? '',
      })
    }
  }, [munDialog, provincias])

  async function saveProvincia(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const res = provDialog.editing
      ? await updateProvincia({ id: provDialog.editing.id, nome: provForm.nome, sigla: provForm.sigla })
      : await createProvincia(provForm)
    setPending(false)
    if (res.ok) {
      toast.success(res.message)
      setProvDialog({ open: false, editing: null })
      router.refresh()
    } else toast.error(res.error)
  }

  async function saveMunicipio(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const res = munDialog.editing
      ? await updateMunicipio({ id: munDialog.editing.id, nome: munForm.nome })
      : await createMunicipio({ provinciaId: Number(munForm.provinciaId), nome: munForm.nome })
    setPending(false)
    if (res.ok) {
      toast.success(res.message)
      setMunDialog({ open: false, editing: null })
      router.refresh()
    } else toast.error(res.error)
  }

  const columns: Column<MunicipioRow>[] = [
    {
      key: 'nome',
      header: 'Município',
      sortValue: (r) => r.nome,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <MapPinIcon className="size-4 text-muted-foreground" />
          <span className="text-sm font-medium">{r.nome}</span>
        </div>
      ),
    },
    {
      key: 'provincia',
      header: 'Província',
      sortValue: (r) => r.provincia_nome,
      render: (r) => (
        <span className="text-sm">
          {r.provincia_nome}
          {r.provincia_sigla && <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{r.provincia_sigla}</span>}
        </span>
      ),
    },
    {
      key: 'utilizadores',
      header: 'Utilizadores',
      sortValue: (r) => r.utilizadores,
      align: 'right',
      render: (r) => <span className="font-mono text-xs tabular-nums text-muted-foreground">{r.utilizadores}</span>,
    },
    {
      key: 'acoes',
      header: '',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Renomear ${r.nome}`}
            onClick={() => setMunDialog({ open: true, editing: r })}
          >
            <PencilIcon className="size-3.5" />
          </Button>
          <ActionButton
            size="icon-sm"
            variant="ghost"
            confirm={{
              title: `Eliminar ${r.nome}?`,
              description: 'O município é removido se não tiver utilizadores associados.',
              confirmLabel: 'Eliminar',
            }}
            action={() => deleteMunicipio(r.id)}
          >
            <Trash2Icon className="size-3.5" />
          </ActionButton>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_1fr]">
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold">Províncias</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">{provincias.length} províncias de Angola</p>
            </div>
            <Button size="sm" onClick={() => setProvDialog({ open: true, editing: null })}>
              <PlusIcon className="size-4" />
              Nova
            </Button>
          </div>
          <ul className="divide-y divide-border/70">
            {provincias.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted font-mono text-[10px] font-semibold text-muted-foreground">
                  {p.sigla ?? '—'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.nome}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.municipios} {p.municipios === 1 ? 'município' : 'municípios'} · {p.utilizadores}{' '}
                    {p.utilizadores === 1 ? 'utilizador' : 'utilizadores'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Editar ${p.nome}`}
                    onClick={() => setProvDialog({ open: true, editing: p })}
                  >
                    <PencilIcon className="size-3.5" />
                  </Button>
                  <ActionButton
                    size="icon-sm"
                    variant="ghost"
                    confirm={{
                      title: `Eliminar ${p.nome}?`,
                      description: 'Só é possível eliminar províncias sem municípios associados.',
                      confirmLabel: 'Eliminar',
                    }}
                    action={() => deleteProvincia(p.id)}
                  >
                    <Trash2Icon className="size-3.5" />
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <div className="mb-3">
            <h2 className="font-display text-base font-semibold">Municípios</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Os municípios são usados para localizar utilizadores e analisar a carteira por província.
            </p>
          </div>
          <DataTable
            rows={municipios}
            columns={columns}
            getRowId={(r) => r.id}
            searchKeys={['nome', 'provincia_nome']}
            searchPlaceholder="Município ou província…"
            filters={[
              {
                key: 'provincia',
                label: 'Província',
                options: provincias.map((p) => ({ value: String(p.id), label: p.nome })),
                match: (r, v) => String(r.provincia_id) === v,
              },
            ]}
            pageSize={12}
            toolbarEnd={
              <Button size="sm" onClick={() => setMunDialog({ open: true, editing: null })}>
                <PlusIcon className="size-4" />
                Novo município
              </Button>
            }
            emptyTitle="Sem municípios"
            emptyDescription="Adicione municípios às províncias para localizar utilizadores."
          />
        </section>
      </div>

      <Dialog open={provDialog.open} onOpenChange={(open) => setProvDialog((s) => ({ ...s, open }))}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{provDialog.editing ? 'Editar província' : 'Nova província'}</DialogTitle>
            <DialogDescription>Indique o nome e a sigla oficial usada nos documentos.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveProvincia} className="grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prov-nome">Nome</Label>
              <Input id="prov-nome" value={provForm.nome} onChange={(e) => setProvForm((f) => ({ ...f, nome: e.target.value }))} required minLength={3} className="h-9 bg-background" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prov-sigla">Sigla</Label>
              <Input
                id="prov-sigla"
                value={provForm.sigla}
                onChange={(e) => setProvForm((f) => ({ ...f, sigla: e.target.value.toUpperCase() }))}
                required
                minLength={2}
                maxLength={5}
                className="h-9 bg-background font-mono uppercase"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProvDialog({ open: false, editing: null })} disabled={pending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pending}>
                {provDialog.editing ? 'Guardar' : 'Criar província'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={munDialog.open} onOpenChange={(open) => setMunDialog((s) => ({ ...s, open }))}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{munDialog.editing ? 'Renomear município' : 'Novo município'}</DialogTitle>
            <DialogDescription>Os municípios pertencem sempre a uma província.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveMunicipio} className="grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mun-prov">Província</Label>
              <SelectNative
                id="mun-prov"
                value={munForm.provinciaId}
                onChange={(e) => setMunForm((f) => ({ ...f, provinciaId: e.target.value }))}
                disabled={Boolean(munDialog.editing)}
                required
              >
                <option value="">Selecionar…</option>
                {provincias.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mun-nome">Nome do município</Label>
              <Input id="mun-nome" value={munForm.nome} onChange={(e) => setMunForm((f) => ({ ...f, nome: e.target.value }))} required minLength={2} className="h-9 bg-background" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMunDialog({ open: false, editing: null })} disabled={pending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pending}>
                {munDialog.editing ? 'Guardar' : 'Adicionar município'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
