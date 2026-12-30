'use client'

import * as React from 'react'
import { ArrowRightIcon, EyeIcon, EyeOffIcon, HandCoinsIcon, IdCardIcon, Loader2Icon, PiggyBankIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { registerAccount } from '@/app/actions/register'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { DOCUMENTO_TIPOS, statusMeta } from '@/lib/status'

type Municipio = { id: number; nome: string; provincia: string }

const ROLE_OPTIONS = [
  {
    value: 'DEVEDOR' as const,
    title: 'Sou devedor',
    text: 'Quero pedir um empréstimo, receber propostas de credores e pagar as prestações.',
    icon: HandCoinsIcon,
  },
  {
    value: 'CREDOR' as const,
    title: 'Sou credor',
    text: 'Quero financiar pedidos de empréstimo e acompanhar os meus investimentos.',
    icon: PiggyBankIcon,
  },
]

export function RegisterForm({ municipios }: { municipios: Municipio[] }) {
  const [form, setForm] = React.useState({
    tipo: 'DEVEDOR' as 'DEVEDOR' | 'CREDOR',
    name: '',
    sobrenome: '',
    email: '',
    telefone: '',
    nif: '',
    rendimentoMensal: '',
    despesasMensais: '',
    municipio_id: '',
    documento_tipo: 'BILHETE_IDENTIDADE' as 'BILHETE_IDENTIDADE' | 'PASSAPORTE' | 'COMPROVATIVO_RENDIMENTOS',
    documento_numero: '',
    documento_emissao: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = React.useState(false)
  const [documentoFrente, setDocumentoFrente] = React.useState<File | null>(null)
  const [documentoVerso, setDocumentoVerso] = React.useState<File | null>(null)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    setError(null)
    if (form.password !== form.confirmPassword) {
      setError('As palavras-passe não coincidem.')
      return
    }
    setPending(true)
    try {
      const result = await registerAccount({
        tipo: form.tipo,
        name: form.name,
        sobrenome: form.sobrenome,
        email: form.email,
        telefone: form.telefone,
        nif: form.nif,
        rendimentoMensal: form.rendimentoMensal ? Number(form.rendimentoMensal) : undefined,
        despesasMensais: form.despesasMensais ? Number(form.despesasMensais) : undefined,
        municipio_id: Number(form.municipio_id),
        documento_tipo: form.documento_tipo,
        documento_numero: form.documento_numero,
        documento_emissao: form.documento_emissao,
        documento_frente: documentoFrente ?? undefined,
        documento_verso: documentoVerso ?? undefined,
        password: form.password,
        confirmPassword: form.confirmPassword,
      })
      if (!result.ok) {
        setError(result.error)
        setPending(false)
        return
      }

      toast.success(result.message ?? 'Conta criada. Aguarde a aprovacao da administracao.')
      window.location.assign('/entrar?registo=pendente')
    } catch {
      setError('Não foi possível criar a conta. Tente novamente.')
      setPending(false)
    }
  }

  const provincias = React.useMemo(() => {
    const map = new Map<string, Municipio[]>()
    for (const m of municipios) {
      const list = map.get(m.provincia) ?? []
      list.push(m)
      map.set(m.provincia, list)
    }
    return [...map.entries()]
  }, [municipios])

  return (
    <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <p className="font-mono text-[11px] tracking-widest text-primary uppercase">Nova conta</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-balance sm:text-3xl">Criar conta na ESM Credix</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Escolha o seu perfil. Devedores submetem pedidos de empréstimo; credores apresentam propostas de
        financiamento. Cada perfil tem um painel próprio.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Tipo de conta</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((opt) => {
              const active = form.tipo === opt.value
              const Icon = opt.icon
              return (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors focus-within:ring-3 focus-within:ring-ring/40 ${
                    active ? 'border-primary bg-primary/8' : 'border-border bg-background hover:bg-muted/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="tipo"
                    value={opt.value}
                    checked={active}
                    onChange={() => set('tipo', opt.value)}
                    className="sr-only"
                  />
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${
                      active ? 'border-primary/40 bg-primary/12 text-primary' : 'border-border bg-muted text-muted-foreground'
                    }`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{opt.title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{opt.text}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-name">Nome próprio</Label>
            <Input
              id="reg-name"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              autoComplete="given-name"
              required
              className="h-9 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-sobrenome">Sobrenome</Label>
            <Input
              id="reg-sobrenome"
              value={form.sobrenome}
              onChange={(e) => set('sobrenome', e.target.value)}
              autoComplete="family-name"
              required
              className="h-9 bg-background"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-income">Rendimento mensal líquido (Kz){form.tipo === 'DEVEDOR' ? ' *' : ''}</Label>
            <Input id="reg-income" type="number" min={0} step={100} value={form.rendimentoMensal} onChange={(e) => set('rendimentoMensal', e.target.value)} required={form.tipo === 'DEVEDOR'} className="h-9 bg-background" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-expenses">Despesas mensais essenciais (Kz)</Label>
            <Input id="reg-expenses" type="number" min={0} step={100} value={form.despesasMensais} onChange={(e) => set('despesasMensais', e.target.value)} className="h-9 bg-background" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-email">E-mail</Label>
          <Input
            id="reg-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="nome@exemplo.ao"
            required
            className="h-9 bg-background"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-tel">Telefone</Label>
            <Input
              id="reg-tel"
              value={form.telefone}
              onChange={(e) => set('telefone', e.target.value)}
              placeholder="+244 9xx xxx xxx"
              autoComplete="tel"
              className="h-9 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-nif">NIF</Label>
            <Input
              id="reg-nif"
              value={form.nif}
              onChange={(e) => set('nif', e.target.value)}
              placeholder="Ex.: 007410994LA046"
              inputMode="text"
              maxLength={14}
              className="h-9 bg-background"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-mun">Município</Label>
          <SelectNative
            id="reg-mun"
            value={form.municipio_id}
            onChange={(e) => set('municipio_id', e.target.value)}
            required
          >
            <option value="">Selecionar…</option>
            {provincias.map(([provincia, list]) => (
              <optgroup key={provincia} label={provincia}>
                {list.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.nome}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectNative>
        </div>

        <fieldset className="rounded-xl border border-border bg-muted/30 p-4">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-medium">
            <IdCardIcon className="size-4 text-primary" />
            Documento de identificação
          </legend>
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
            Obrigatório para verificação KYC. A administração analisa o documento antes de aprovar operações de crédito.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reg-doc-tipo">Tipo de documento</Label>
              <SelectNative
                id="reg-doc-tipo"
                value={form.documento_tipo}
                onChange={(e) => set('documento_tipo', e.target.value as typeof form.documento_tipo)}
                required
              >
                {DOCUMENTO_TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {statusMeta(t).label}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reg-doc-num">Número do documento</Label>
              <Input
                id="reg-doc-num"
                value={form.documento_numero}
                onChange={(e) => set('documento_numero', e.target.value)}
                placeholder="Conforme o documento"
                required
                minLength={3}
                maxLength={60}
                className="h-9 bg-background"
              />
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-1.5 sm:max-w-48">
            <Label htmlFor="reg-doc-emissao">Data de emissão (opcional)</Label>
            <Input
              id="reg-doc-emissao"
              type="date"
              value={form.documento_emissao}
              onChange={(e) => set('documento_emissao', e.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className="h-9 bg-background"
            />
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reg-doc-front">Fotografia da frente (opcional)</Label>
              <Input
                id="reg-doc-front"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setDocumentoFrente(event.target.files?.[0] ?? null)}
                className="h-auto bg-background py-2 text-xs"
              />
              {documentoFrente && <p className="truncate text-xs text-muted-foreground">{documentoFrente.name}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reg-doc-back">Fotografia do verso (opcional)</Label>
              <Input
                id="reg-doc-back"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setDocumentoVerso(event.target.files?.[0] ?? null)}
                className="h-auto bg-background py-2 text-xs"
              />
              {documentoVerso && <p className="truncate text-xs text-muted-foreground">{documentoVerso.name}</p>}
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Imagens JPEG, PNG ou WebP até 5 MB cada. O documento será analisado pela administração.
          </p>
        </fieldset>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-password">Palavra-passe</Label>
            <div className="relative">
              <Input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
                placeholder="Mínimo 8 caracteres"
                required
                minLength={8}
                className="h-9 bg-background pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-confirm">Confirmar palavra-passe</Label>
            <Input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(e) => set('confirmPassword', e.target.value)}
              required
              minLength={8}
              className="h-9 bg-background"
            />
          </div>
        </div>

        {form.confirmPassword && form.password !== form.confirmPassword && (
          <p className="text-xs text-destructive">As palavras-passe não coincidem.</p>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="h-10 w-full text-sm" disabled={pending}>
          {pending ? <Loader2Icon className="size-4 animate-spin" /> : null}
          {pending ? 'A criar conta…' : 'Criar conta e entrar'}
          {!pending && <ArrowRightIcon className="size-4" />}
        </Button>
      </form>
    </section>
  )
}
