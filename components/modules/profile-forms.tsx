'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Loader2Icon, SaveIcon, ShieldCheckIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { changeOwnPassword, updateOwnProfile } from '@/app/actions/profile'
import { SignOutButton } from '@/components/auth/sign-out-button'
import { TwoFactorSettings } from '@/components/auth/two-factor-settings'

export type ProfileData = {
  name: string
  sobrenome: string
  email: string
  telefone: string | null
  nif: string | null
}

export function ProfileForms({ profile, municipios }: { profile: ProfileData & { municipioId: number | null }; municipios: { id: number; nome: string; provincia: string }[] }) {
  const router = useRouter()
  const [form, setForm] = React.useState({
    name: profile.name,
    sobrenome: profile.sobrenome,
    telefone: profile.telefone ?? '',
    nif: profile.nif ?? '',
    municipioId: profile.municipioId ? String(profile.municipioId) : '',
  })
  const [savingProfile, setSavingProfile] = React.useState(false)

  const [pass, setPass] = React.useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [savingPass, setSavingPass] = React.useState(false)

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (savingProfile) return
    setSavingProfile(true)
    const res = await updateOwnProfile({ ...form, municipioId: Number(form.municipioId) })
    setSavingProfile(false)
    if (res.ok) {
      toast.success(res.message ?? 'Perfil atualizado.')
      router.refresh()
    } else toast.error(res.error)
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault()
    if (savingPass) return
    setSavingPass(true)
    const res = await changeOwnPassword(pass)
    setSavingPass(false)
    if (res.ok) {
      toast.success(res.message ?? 'Palavra-passe alterada.')
      setPass({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } else toast.error(res.error)
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-semibold">Dados pessoais</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Informação visível no registo de operações e notificações.</p>
        <div className="mt-4 grid grid-cols-1 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pf-municipio">Município</Label>
            <SelectNative id="pf-municipio" required value={form.municipioId} onChange={(e) => setForm((f) => ({ ...f, municipioId: e.target.value }))}>
              <option value="">Selecione o município</option>
              {municipios.map((m) => <option key={m.id} value={m.id}>{m.nome} · {m.provincia}</option>)}
            </SelectNative>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-name">Nome próprio</Label>
              <Input id="pf-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required className="h-9 bg-background" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-sobrenome">Sobrenome</Label>
              <Input id="pf-sobrenome" value={form.sobrenome} onChange={(e) => setForm((f) => ({ ...f, sobrenome: e.target.value }))} required className="h-9 bg-background" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-tel">Telefone</Label>
              <Input id="pf-tel" value={form.telefone} onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))} className="h-9 bg-background" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-nif">NIF</Label>
              <Input id="pf-nif" value={form.nif} onChange={(e) => setForm((f) => ({ ...f, nif: e.target.value }))} placeholder="Ex.: 007410994LA046" className="h-9 bg-background" />
              <p className="text-xs text-muted-foreground">14 caracteres: 9 dígitos, 2 letras e 3 dígitos.</p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pf-email">E-mail de acesso</Label>
            <Input id="pf-email" value={profile.email} disabled readOnly className="h-9 bg-muted" />
            <p className="text-xs text-muted-foreground">O e-mail de acesso não pode ser alterado nesta consola.</p>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? <Loader2Icon className="size-4 animate-spin" /> : <SaveIcon className="size-4" />}
              Guardar alterações
            </Button>
          </div>
        </div>
      </form>

      <div className="flex flex-col gap-6">
        <form onSubmit={savePassword} className="rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <ShieldCheckIcon className="size-4 text-primary" />
            Palavra-passe
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ao alterar a palavra-passe, todas as outras sessões são encerradas.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pw-current">Palavra-passe atual</Label>
              <Input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                value={pass.currentPassword}
                onChange={(e) => setPass((p) => ({ ...p, currentPassword: e.target.value }))}
                required
                className="h-9 bg-background"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pw-new">Nova palavra-passe</Label>
                <Input
                  id="pw-new"
                  type="password"
                  autoComplete="new-password"
                  value={pass.newPassword}
                  onChange={(e) => setPass((p) => ({ ...p, newPassword: e.target.value }))}
                  required
                  minLength={8}
                  className="h-9 bg-background"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pw-confirm">Confirmar nova</Label>
                <Input
                  id="pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={pass.confirmPassword}
                  onChange={(e) => setPass((p) => ({ ...p, confirmPassword: e.target.value }))}
                  required
                  minLength={8}
                  className="h-9 bg-background"
                />
              </div>
            </div>
            {pass.confirmPassword && pass.newPassword !== pass.confirmPassword && (
              <p className="text-xs text-destructive">A confirmação não corresponde à nova palavra-passe.</p>
            )}
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="outline"
                disabled={savingPass || !pass.currentPassword || pass.newPassword.length < 8 || pass.newPassword !== pass.confirmPassword}
              >
                {savingPass && <Loader2Icon className="size-4 animate-spin" />}
                Alterar palavra-passe
              </Button>
            </div>
          </div>
        </form>

        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Sessão</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Termine a sessão neste dispositivo. Será redirecionado para o ecrã de início de sessão.
          </p>
          <div className="mt-4">
            <SignOutButton variant="outline" />
          </div>
        </div>
        <TwoFactorSettings />
      </div>
    </div>
  )
}
