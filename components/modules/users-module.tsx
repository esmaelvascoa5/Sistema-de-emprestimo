'use client'

import * as React from 'react'
import { DocumentImage } from '@/components/modules/document-preview'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BanIcon,
  CircleCheckIcon,
  IdCardIcon,
  KeyRoundIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  PlusIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UserCogIcon,
} from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { DataTable, type Column } from '@/components/data-table'
import { DetailSheet, DetailField, DetailSection } from '@/components/detail-sheet'
import { ActionButton } from '@/components/action-button'
import { StatusBadge } from '@/components/status-badge'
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
import { createUser, deleteUser, resetUserPassword, updateUserDetails, updateUserStatus, updateUserTipo } from '@/app/actions/users'
import { USER_STATUS, USER_TIPOS, statusMeta } from '@/lib/status'
import { formatDate, formatKzCompact, fullName, initials } from '@/lib/format'

export type UserRow = {
  id: string
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  nif: string | null
  tipo: string
  status: string
  criado_em: string
  municipio_id: number | null
  municipio: string | null
  provincia: string | null
  pedidos: number
  contratos: number
  volume: number
  documentos: number
  documentos_pendentes: number
  documentos_validados: number
  penalizacoes_ativas: number
  contas: number
}

export type MunicipioOption = { id: number; nome: string; provincia: string }

export type KycDocument = {
  id: number
  usuario_id: string
  tipo_documento: string
  numero_documento: string
  data_emissao: string | null
  status: string
  tem_frente: boolean | number
  tem_verso: boolean | number
}

export function UsersModule({
  rows,
  municipios,
  documentos,
  initialSearch,
}: {
  rows: UserRow[]
  municipios: MunicipioOption[]
  documentos: KycDocument[]
  initialSearch?: string
}) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const selected = rows.find((r) => r.id === selectedId) ?? null

  const columns: Column<UserRow>[] = [
    {
      key: 'name',
      header: 'Utilizador',
      sortValue: (r) => `${r.name} ${r.sobrenome}`,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-display text-[11px] font-semibold text-muted-foreground">
            {initials(r.name, r.sobrenome)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{fullName(r)}</p>
            <p className="truncate text-xs text-muted-foreground">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'tipo',
      header: 'Perfil',
      sortValue: (r) => r.tipo,
      render: (r) => <StatusBadge status={r.tipo} />,
    },
    {
      key: 'local',
      header: 'Localização',
      sortValue: (r) => r.provincia ?? '',
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{r.municipio ?? '—'}</p>
          <p className="truncate text-xs text-muted-foreground">{r.provincia ?? 'Sem província'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'atividade',
      header: 'Pedidos / Contratos',
      sortValue: (r) => r.pedidos + r.contratos,
      align: 'right',
      render: (r) => (
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {r.pedidos} / {r.contratos}
        </span>
      ),
    },
    {
      key: 'volume',
      header: 'Volume',
      sortValue: (r) => r.volume,
      align: 'right',
      render: (r) => <span className="font-mono text-xs tabular-nums">{r.volume > 0 ? formatKzCompact(r.volume) : '—'}</span>,
    },
    {
      key: 'criado',
      header: 'Registo',
      sortValue: (r) => r.criado_em,
      align: 'right',
      render: (r) => <span className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(r.criado_em)}</span>,
    },
  ]

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchKeys={['name', 'sobrenome', 'email', 'telefone', 'nif']}
        searchPlaceholder="Nome, e-mail, telefone ou NIF…"
        initialSearch={initialSearch}
        filters={[
          {
            key: 'status',
            label: 'Estado',
            options: USER_STATUS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.status === v,
          },
          {
            key: 'tipo',
            label: 'Perfil',
            options: USER_TIPOS.map((s) => ({ value: s, label: statusMeta(s).label })),
            match: (r, v) => r.tipo === v,
          },
        ]}
        pageSize={10}
        onRowClick={(r) => setSelectedId(r.id)}
        toolbarEnd={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <PlusIcon className="size-4" />
            Novo utilizador
          </Button>
        }
        emptyTitle="Sem utilizadores"
        emptyDescription="Nenhuma conta corresponde aos filtros aplicados."
      />

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} municipios={municipios} />

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? fullName(selected) : ''}
        subtitle={selected ? selected.email : undefined}
      >
        {selected && <UserDetail row={selected} municipios={municipios} documentos={documentos} onDeleted={() => setSelectedId(null)} />}
      </DetailSheet>
    </>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: 'bad' }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
      <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={tone === 'bad' ? 'mt-1 font-display text-base leading-tight font-semibold tabular-nums text-destructive' : 'mt-1 font-display text-base leading-tight font-semibold tabular-nums'}>
        {value}
      </p>
    </div>
  )
}

function UserDetail({ row, municipios, documentos, onDeleted }: { row: UserRow; municipios: MunicipioOption[]; documentos: KycDocument[]; onDeleted: () => void }) {
  const [tipo, setTipo] = React.useState(row.tipo)
  const [password, setPassword] = React.useState('')
  const [edit, setEdit] = React.useState({ name: row.name, sobrenome: row.sobrenome, email: row.email, telefone: row.telefone ?? '', nif: row.nif ?? '', municipioId: row.municipio_id ? String(row.municipio_id) : '' })
  React.useEffect(() => {
    setTipo(row.tipo)
    setPassword('')
    setEdit({ name: row.name, sobrenome: row.sobrenome, email: row.email, telefone: row.telefone ?? '', nif: row.nif ?? '', municipioId: row.municipio_id ? String(row.municipio_id) : '' })
  }, [row.id, row.tipo])

  const isSelfBlocked = row.status === 'ATIVO'

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={row.tipo} />
        <StatusBadge status={row.status} />
        {row.penalizacoes_ativas > 0 && (
          <StatusBadge label={`${row.penalizacoes_ativas} penalização(ões) ativa(s)`} tone="bad" />
        )}
        {row.documentos_validados > 0 && <StatusBadge label="KYC verificado" tone="ok" />}
      </div>

      <DetailSection title="Atividade na plataforma">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MiniStat label="Pedidos" value={String(row.pedidos)} />
          <MiniStat label="Contratos" value={String(row.contratos)} />
          <MiniStat label="Volume" value={formatKzCompact(row.volume)} />
          <MiniStat label="Docs. pendentes" value={String(row.documentos_pendentes)} tone={row.documentos_pendentes > 0 ? 'bad' : undefined} />
        </div>
      </DetailSection>

      <DetailSection title="Contacto e identificação">
        <dl className="grid grid-cols-2 gap-4">
          <DetailField label="E-mail">
            <span className="flex items-start gap-1.5">
              <MailIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span className="break-all">{row.email}</span>
            </span>
          </DetailField>
          <DetailField label="Telefone">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <PhoneIcon className="size-3.5 shrink-0 text-muted-foreground" />
              {row.telefone ?? '—'}
            </span>
          </DetailField>
          <DetailField label="NIF">{row.nif ?? '—'}</DetailField>
          <DetailField label="Contas bancárias">{row.contas}</DetailField>
          <DetailField label="Município">
            <span className="flex items-center gap-1.5">
              <MapPinIcon className="size-3.5 shrink-0 text-muted-foreground" />
              {row.municipio ?? '—'}
            </span>
          </DetailField>
          <DetailField label="Província">{row.provincia ?? '—'}</DetailField>
          <DetailField label="Registado em">{formatDate(row.criado_em)}</DetailField>
          <DetailField label="Documentos">{row.documentos} submetidos</DetailField>
        </dl>
      </DetailSection>

      <DetailSection title="Editar dados da conta">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5"><Label htmlFor={`user-name-${row.id}`}>Nome</Label><Input id={`user-name-${row.id}`} value={edit.name} onChange={(event) => setEdit((value) => ({ ...value, name: event.target.value }))} maxLength={60} /></div>
          <div className="grid gap-1.5"><Label htmlFor={`user-surname-${row.id}`}>Sobrenome</Label><Input id={`user-surname-${row.id}`} value={edit.sobrenome} onChange={(event) => setEdit((value) => ({ ...value, sobrenome: event.target.value }))} maxLength={90} /></div>
          <div className="grid gap-1.5"><Label htmlFor={`user-email-${row.id}`}>E-mail</Label><Input id={`user-email-${row.id}`} type="email" value={edit.email} onChange={(event) => setEdit((value) => ({ ...value, email: event.target.value }))} /></div>
          <div className="grid gap-1.5"><Label htmlFor={`user-phone-${row.id}`}>Telefone</Label><Input id={`user-phone-${row.id}`} value={edit.telefone} onChange={(event) => setEdit((value) => ({ ...value, telefone: event.target.value }))} maxLength={30} /></div>
          <div className="grid gap-1.5"><Label htmlFor={`user-nif-${row.id}`}>NIF</Label><Input id={`user-nif-${row.id}`} value={edit.nif} onChange={(event) => setEdit((value) => ({ ...value, nif: event.target.value.toUpperCase() }))} maxLength={14} /></div>
          <div className="grid gap-1.5"><Label htmlFor={`user-municipio-${row.id}`}>Município</Label><SelectNative id={`user-municipio-${row.id}`} value={edit.municipioId} onChange={(event) => setEdit((value) => ({ ...value, municipioId: event.target.value }))}>
            <option value="">Selecionar município</option>
            {municipios.map((municipio) => <option key={municipio.id} value={String(municipio.id)}>{municipio.nome} · {municipio.provincia}</option>)}
          </SelectNative></div>
        </div>
        <ActionButton className="mt-3" disabled={!edit.municipioId} action={() => updateUserDetails({ userId: row.id, ...edit, municipioId: Number(edit.municipioId) })}>
          Guardar dados
        </ActionButton>
      </DetailSection>

      <DetailSection title="Verificação KYC">
        <KycDetail row={row} documentos={documentos} />
      </DetailSection>

      <DetailSection title="Estado da conta">
        <div className="flex flex-wrap gap-2">
          {USER_STATUS.map((s) => (
            <ActionButton
              key={s}
              size="sm"
              variant={s === row.status ? 'secondary' : s === 'BLOQUEADO' || s === 'SUSPENSO' ? 'destructive' : 'outline'}
              disabled={s === row.status}
              action={() => updateUserStatus({ userId: row.id, status: s })}
              confirm={
                s === 'BLOQUEADO' || s === 'SUSPENSO'
                  ? {
                      title: s === 'BLOQUEADO' ? 'Bloquear utilizador?' : 'Suspender utilizador?',
                      description:
                        'As sessões abertas são encerradas imediatamente e o utilizador deixa de conseguir iniciar sessão até ser reativado.',
                      confirmLabel: s === 'BLOQUEADO' ? 'Bloquear' : 'Suspender',
                    }
                  : undefined
              }
            >
              {s === 'ATIVO' && <CircleCheckIcon className="size-3.5" />}
              {(s === 'BLOQUEADO' || s === 'SUSPENSO') && <BanIcon className="size-3.5" />}
              {statusMeta(s).label}
            </ActionButton>
          ))}
        </div>
        {isSelfBlocked && (
          <p className="mt-2 text-xs text-muted-foreground">
            Bloquear ou suspender encerra todas as sessões ativas deste utilizador.
          </p>
        )}
      </DetailSection>

      <DetailSection title="Perfil de acesso">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SelectNative value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Perfil de acesso">
            {USER_TIPOS.map((t) => (
              <option key={t} value={t}>
                {statusMeta(t).label}
              </option>
            ))}
          </SelectNative>
          <ActionButton
            variant="outline"
            className="shrink-0"
            disabled={tipo === row.tipo}
            action={() => updateUserTipo({ userId: row.id, tipo })}
          >
            <UserCogIcon className="size-4" />
            Aplicar perfil
          </ActionButton>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Credores financiam pedidos; devedores submetem pedidos; administradores acedem a esta consola.
        </p>
      </DetailSection>

      <DetailSection title="Segurança">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="Nova palavra-passe (mín. 8 caracteres)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-9 bg-background"
            aria-label="Nova palavra-passe"
          />
          <ActionButton
            variant="outline"
            className="shrink-0"
            disabled={password.length < 8}
            action={() => resetUserPassword({ userId: row.id, password })}
            onSuccess={() => setPassword('')}
          >
            <KeyRoundIcon className="size-4" />
            Redefinir
          </ActionButton>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
          <div className="flex items-start gap-2">
            <ShieldAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Eliminar a conta é permanente. Contas com histórico de crédito não podem ser eliminadas — bloqueie-as.
            </p>
          </div>
          <ActionButton
            variant="destructive"
            size="sm"
            confirm={{
              title: 'Eliminar utilizador?',
              description: `A conta ${row.email} e as credenciais de acesso serão removidas permanentemente.`,
              confirmLabel: 'Eliminar',
            }}
            action={() => deleteUser(row.id)}
            onSuccess={onDeleted}
          >
            <Trash2Icon className="size-3.5" />
            Eliminar
          </ActionButton>
        </div>
      </DetailSection>
    </>
  )
}

function KycDetail({ row, documentos }: { row: UserRow; documentos: KycDocument[] }) {
  const docs = documentos.filter((d) => d.usuario_id === row.id)
  if (docs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Sem documento de identificação submetido. O documento é obrigatório no registo de devedores e credores.
      </p>
    )
  }
  const pendentes = docs.filter((d) => d.status === 'PENDENTE').length
  return (
    <div className="flex flex-col gap-2">
      {docs.map((d) => (
        <div
          key={d.id}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2"
        >
          <IdCardIcon className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{statusMeta(d.tipo_documento).label}</p>
            <p className="font-mono text-[11px] text-muted-foreground">
              n.º {d.numero_documento}
              {d.data_emissao ? ` · emissão ${formatDate(d.data_emissao)}` : ''}
            </p>
          </div>
          <StatusBadge status={d.status} />
        {(Boolean(d.tem_frente) || Boolean(d.tem_verso)) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Boolean(d.tem_frente) && (
              <figure className="rounded-lg border border-border bg-background p-2">
                <DocumentImage src={`/api/admin/kyc/${d.id}/front`} alt={`Frente do documento ${d.numero_documento}`} />
                <figcaption className="mt-1 text-xs text-muted-foreground">Frente</figcaption>
              </figure>
            )}
            {Boolean(d.tem_verso) && (
              <figure className="rounded-lg border border-border bg-background p-2">
                <DocumentImage src={`/api/admin/kyc/${d.id}/back`} alt={`Verso do documento ${d.numero_documento}`} />
                <figcaption className="mt-1 text-xs text-muted-foreground">Verso</figcaption>
              </figure>
            )}
          </div>
        )}
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        {pendentes > 0 ? `${pendentes} documento(s) aguarda(m) validação. ` : ''}
        A decisão é tomada na página{' '}
        <Link href="/documentos" className="font-medium text-primary underline-offset-4 hover:underline">
          Documentos
        </Link>
        .
      </p>
    </div>
  )
}

function CreateUserDialog({
  open,
  onOpenChange,
  municipios,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  municipios: MunicipioOption[]
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [form, setForm] = React.useState({
    name: '',
    sobrenome: '',
    email: '',
    telefone: '',
    nif: '',
    tipo: 'DEVEDOR',
    municipio_id: '',
    password: '',
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const result = await createUser({
      ...form,
      municipio_id: Number(form.municipio_id),
    })
    setPending(false)
    if (result.ok) {
      toast.success(result.message ?? 'Conta criada.')
      setForm({ name: '', sobrenome: '', email: '', telefone: '', nif: '', tipo: 'DEVEDOR', municipio_id: '', password: '' })
      onOpenChange(false)
      router.refresh()
    } else {
      toast.error(result.error)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo utilizador</DialogTitle>
          <DialogDescription>
            Crie uma conta de acesso à plataforma. O registo público está fechado — apenas a administração cria contas.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-name">Nome próprio</Label>
              <Input id="u-name" value={form.name} onChange={(e) => set('name', e.target.value)} required className="h-9 bg-background" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-sobrenome">Sobrenome</Label>
              <Input id="u-sobrenome" value={form.sobrenome} onChange={(e) => set('sobrenome', e.target.value)} required className="h-9 bg-background" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="u-email">E-mail</Label>
            <Input id="u-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required className="h-9 bg-background" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-tel">Telefone</Label>
              <Input id="u-tel" type="tel" required minLength={9} maxLength={26} value={form.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="+244 9xx xxx xxx" className="h-9 bg-background" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-nif">NIF</Label>
              <Input id="u-nif" required maxLength={14} pattern="[0-9]{9}[A-Za-z]{2}[0-9]{3}" title="Introduza 9 dígitos, 2 letras e 3 dígitos." value={form.nif} onChange={(e) => set('nif', e.target.value)} placeholder="Ex.: 007410994LA046" className="h-9 bg-background" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-tipo">Perfil</Label>
              <SelectNative id="u-tipo" value={form.tipo} onChange={(e) => set('tipo', e.target.value)}>
                {USER_TIPOS.filter((t) => t !== 'ADMIN').map((t) => (
                  <option key={t} value={t}>
                    {statusMeta(t).label}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-mun">Município</Label>
              <SelectNative id="u-mun" value={form.municipio_id} onChange={(e) => set('municipio_id', e.target.value)} required>
                <option value="">Selecionar…</option>
                {municipios.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} · {m.provincia}
                  </option>
                ))}
              </SelectNative>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="u-pass">Palavra-passe inicial</Label>
            <Input id="u-pass" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} required minLength={8} className="h-9 bg-background" />
            <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres. Partilhe-a por um canal seguro.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              Criar conta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
