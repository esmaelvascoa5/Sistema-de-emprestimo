'use client'

import * as React from 'react'
import { ArrowRightIcon, EyeIcon, EyeOffIcon, HandCoinsIcon, Loader2Icon, PiggyBankIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { registerAccount } from '@/app/actions/register'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { documentNumberPattern, normalizeDocumentNumber } from '@/lib/income-document'
import { MunicipalityPicker } from '@/components/forms/municipality-picker'
import { hasRegistrationDocuments } from '@/lib/registration-documents'
import { registrationPhone, registrationNif } from '@/lib/registration-contact'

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
    comprovativoTipo: 'DECLARACAO_TRABALHO' as 'DECLARACAO_TRABALHO' | 'COMPROVATIVO_RENDIMENTOS',
    comprovativoNumero: '',
    municipio_id: '',
    documento_tipo: 'BILHETE_IDENTIDADE' as 'BILHETE_IDENTIDADE' | 'PASSAPORTE',
    documento_numero: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = React.useState(false)
  const [documentoFrente, setDocumentoFrente] = React.useState<File | null>(null)
  const [documentoVerso, setDocumentoVerso] = React.useState<File | null>(null)
  const [comprovativo, setComprovativo] = React.useState<File | null>(null)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    const phone = registrationPhone.safeParse(form.telefone)
    const nif = registrationNif.safeParse(form.nif)
    if (!phone.success || !nif.success) {
      setError(!phone.success ? phone.error.issues[0].message : !nif.success ? nif.error.issues[0].message : 'Verifique os dados.')
      return
    }
    if (form.name.trim().length < 2 || form.sobrenome.trim().length < 2) {
      setError('Indique o nome e o sobrenome com pelo menos 2 caracteres cada.')
      return
    }
    if (!hasRegistrationDocuments({ tipo: form.documento_tipo, frente: documentoFrente, verso: documentoVerso, comprovativo, exigirComprovativo: form.tipo === 'DEVEDOR' })) {
      setError(form.tipo === 'DEVEDOR'
        ? 'Anexe a identificação e o comprovativo de trabalho ou rendimento.'
        : 'Anexe a identificação, incluindo o verso do BI.')
      return
    }
    if (form.documento_tipo === 'BILHETE_IDENTIDADE' && !documentNumberPattern.test(form.documento_numero)) {
      setError('O número do BI deve ter 9 dígitos, 2 letras e 3 dígitos.')
      return
    }
    if ((form.tipo === 'DEVEDOR' || comprovativo || form.comprovativoNumero) &&
      (!comprovativo || !documentNumberPattern.test(form.comprovativoNumero))) {
      setError('Indique o número do comprovativo no formato de 9 dígitos, 2 letras e 3 dígitos.')
      return
    }
    const images = [documentoFrente, documentoVerso].filter((file): file is File => Boolean(file))
    if (images.some((file) => file.size < 1 || file.size > 5_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) ||
      (comprovativo && (comprovativo.size < 1 || comprovativo.size > 5_000_000 ||
      !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(comprovativo.type)))) {
      setError('Use imagens JPEG, PNG ou WebP, ou PDF para o comprovativo, até 5 MB por ficheiro.')
      return
    }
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
        rendimentoMensal: form.tipo === 'DEVEDOR' && form.rendimentoMensal ? Number(form.rendimentoMensal) : undefined,
        comprovativoTipo: comprovativo ? form.comprovativoTipo : undefined,
        comprovativoNumero: comprovativo ? form.comprovativoNumero : undefined,
        comprovativoArquivo: comprovativo ?? undefined,
        municipio_id: Number(form.municipio_id),
        documento_tipo: form.documento_tipo,
        documento_numero: form.documento_numero,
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

  return (
    <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <p className="font-mono text-[11px] tracking-widest text-primary uppercase">Nova conta</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-balance sm:text-3xl">Criar conta na ESM Credix</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Escolha o seu perfil. Devedores submetem pedidos de empréstimo; credores apresentam propostas de
        financiamento. Cada perfil tem um painel próprio.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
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
                    onChange={() => {
                      set('tipo', opt.value)
                      if (opt.value === 'DEVEDOR' && form.documento_tipo !== 'BILHETE_IDENTIDADE') {
                        set('documento_tipo', 'BILHETE_IDENTIDADE')
                        set('documento_numero', '')
                        setDocumentoFrente(null)
                        setDocumentoVerso(null)
                      }
                      if (opt.value === 'CREDOR') {
                        set('rendimentoMensal', '')
                        set('comprovativoNumero', '')
                        setComprovativo(null)
                      }
                    }}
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

        <h2 className="border-b pb-2 text-base font-semibold">Dados pessoais</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-name">Nome próprio</Label>
            <Input
              id="reg-name"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              autoComplete="given-name"
              required
              minLength={2}
              maxLength={60}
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
              minLength={2}
              maxLength={90}
              className="h-9 bg-background"
            />
          </div>
        </div>

        {form.tipo === 'DEVEDOR' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reg-income">Rendimento mensal líquido (Kz){form.tipo === 'DEVEDOR' ? ' *' : ''}</Label>
            <Input id="reg-income" type="number" min={0} max={1000000000} step="0.01" value={form.rendimentoMensal} onChange={(e) => set('rendimentoMensal', e.target.value)} required={form.tipo === 'DEVEDOR'} className="h-9 bg-background" />
          </div>

        </div>}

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
              type="tel"
              required
              minLength={9}
              maxLength={26}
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
              required
              value={form.nif}
              onChange={(e) => set('nif', e.target.value)}
              placeholder="Ex.: 007410994LA046"
              inputMode="text"
              maxLength={14}
              pattern="[0-9]{9}[A-Za-z]{2}[0-9]{3}"
              title="Introduza 9 dígitos, 2 letras e 3 dígitos."
              className="h-9 bg-background"
            />
          </div>
        </div>

        <MunicipalityPicker municipios={municipios} value={form.municipio_id} onChange={value => set('municipio_id', value)} />

        <fieldset className="grid gap-4 rounded-xl border border-border bg-muted/30 p-4">
          <legend className="px-1 text-sm font-semibold">Identificação</legend>
          <p className="text-xs text-muted-foreground">Indique os dados do documento e anexe as imagens legíveis.</p>
          <div className="grid gap-1.5">
            <Label htmlFor="reg-doc-tipo">Tipo de identificação</Label>
            <SelectNative id="reg-doc-tipo" value={form.tipo === 'DEVEDOR' ? 'BILHETE_IDENTIDADE' : form.documento_tipo} onChange={(e) => {
              set('documento_tipo', e.target.value as typeof form.documento_tipo)
              set('documento_numero', '')
              setDocumentoFrente(null)
              setDocumentoVerso(null)
            }}>
              <option value="BILHETE_IDENTIDADE">Bilhete de identidade</option>
              {form.tipo === 'CREDOR' && <option value="PASSAPORTE">Passaporte</option>}
            </SelectNative>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reg-doc-num">Número de identificação</Label>
            <Input id="reg-doc-num" value={form.documento_numero} onChange={(e) => set('documento_numero', form.documento_tipo === 'BILHETE_IDENTIDADE' ? normalizeDocumentNumber(e.target.value) : e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              pattern={form.documento_tipo === 'BILHETE_IDENTIDADE' ? '[0-9]{9}[A-Z]{2}[0-9]{3}' : '[A-Z0-9]{3,60}'}
              title={form.documento_tipo === 'BILHETE_IDENTIDADE' ? 'Introduza 9 dígitos, 2 letras e 3 dígitos.' : 'Introduza pelo menos 3 caracteres alfanuméricos.'}
              maxLength={form.documento_tipo === 'BILHETE_IDENTIDADE' ? 14 : 60} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="reg-doc-front">{form.documento_tipo === 'BILHETE_IDENTIDADE' ? 'Frente do BI' : 'Página do passaporte'}</Label>
              <Input key={form.documento_tipo} id="reg-doc-front" type="file" required accept="image/jpeg,image/png,image/webp" onChange={(e) => setDocumentoFrente(e.target.files?.[0] ?? null)} />
              {documentoFrente && <p className="text-xs text-muted-foreground">{documentoFrente.name}</p>}
            </div>
            {form.documento_tipo === 'BILHETE_IDENTIDADE' && <div className="grid gap-1.5">
              <Label htmlFor="reg-doc-back">Verso do BI</Label>
              <Input id="reg-doc-back" type="file" required accept="image/jpeg,image/png,image/webp" onChange={(e) => setDocumentoVerso(e.target.files?.[0] ?? null)} />
              {documentoVerso && <p className="text-xs text-muted-foreground">{documentoVerso.name}</p>}
            </div>}
          </div>
          <p className="text-xs text-muted-foreground">Imagens JPEG, PNG ou WebP até 5 MB.</p>
        </fieldset>
        <fieldset className="grid gap-4 rounded-xl border border-border bg-muted/30 p-4">
          <legend className="px-1 text-sm font-semibold">Comprovativo de capacidade financeira {form.tipo === 'CREDOR' ? '(opcional)' : '(obrigatório)'}</legend>
          <p className="text-xs text-muted-foreground">{form.tipo === 'CREDOR' ? 'Pode anexar um comprovativo de trabalho ou rendimento se desejar.' : 'Selecione o comprovativo de trabalho ou de rendimento.'}</p>
          <div className="grid gap-1.5">
            <Label htmlFor="reg-proof-type">Tipo de comprovativo</Label>
            <SelectNative id="reg-proof-type" value={form.comprovativoTipo} onChange={(e) => {
              set('comprovativoTipo', e.target.value as typeof form.comprovativoTipo)
              set('comprovativoNumero', '')
              setComprovativo(null)
            }}>
              <option value="DECLARACAO_TRABALHO">Declaração de trabalho</option>
              <option value="COMPROVATIVO_RENDIMENTOS">Comprovativo de rendimentos</option>
            </SelectNative>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reg-proof-number">Número do comprovativo</Label>
            <Input id="reg-proof-number" value={form.comprovativoNumero} onChange={(e) => set('comprovativoNumero', normalizeDocumentNumber(e.target.value))} placeholder="007410994LA046" pattern="[0-9]{9}[A-Z]{2}[0-9]{3}" title="Introduza 9 dígitos, 2 letras e 3 dígitos." maxLength={14} required={form.tipo === 'DEVEDOR' || Boolean(comprovativo)} />
            <p className="text-xs text-muted-foreground">9 dígitos, 2 letras e 3 dígitos.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reg-proof-file">Anexar comprovativo</Label>
            <Input key={form.tipo + ':' + form.comprovativoTipo} id="reg-proof-file" type="file" required={form.tipo === 'DEVEDOR' || Boolean(form.comprovativoNumero)} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setComprovativo(e.target.files?.[0] ?? null)} />
            {comprovativo && <p className="text-xs text-muted-foreground">{comprovativo.name}</p>}
            <p className="text-xs text-muted-foreground">Imagem ou PDF até 5 MB.</p>
          </div>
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
