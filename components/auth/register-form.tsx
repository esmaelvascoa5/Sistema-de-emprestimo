'use client'

import * as React from 'react'
import { ArrowRightIcon, EyeIcon, EyeOffIcon, HandCoinsIcon, IdCardIcon, Loader2Icon, PiggyBankIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { registerAccount } from '@/app/actions/register'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectNative } from '@/components/select-native'
import { documentNumberPattern, normalizeDocumentNumber } from '@/lib/income-document'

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
  const [selectedDocument, setSelectedDocument] = React.useState<'BILHETE_IDENTIDADE' | 'PASSAPORTE' | 'DECLARACAO_TRABALHO' | 'COMPROVATIVO_RENDIMENTOS'>('BILHETE_IDENTIDADE')
  const [comprovativo, setComprovativo] = React.useState<File | null>(null)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    if (!documentoFrente || (form.documento_tipo === 'BILHETE_IDENTIDADE' && !documentoVerso) || !comprovativo) {
      setError('Anexe o documento de identificação e o comprovativo de trabalho ou rendimento.')
      return
    }
    if (form.documento_tipo === 'BILHETE_IDENTIDADE' && !documentNumberPattern.test(form.documento_numero)) {
      setSelectedDocument('BILHETE_IDENTIDADE')
      setError('O número do BI deve ter 9 dígitos, 2 letras e 3 dígitos.')
      return
    }
    if (!documentNumberPattern.test(form.comprovativoNumero)) {
      setSelectedDocument(form.comprovativoTipo)
      setError('Indique o número do comprovativo no formato de 9 dígitos, 2 letras e 3 dígitos.')
      return
    }
    const images = [documentoFrente, documentoVerso].filter((file): file is File => Boolean(file))
    if (images.some((file) => file.size < 1 || file.size > 5_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) ||
      comprovativo.size < 1 || comprovativo.size > 5_000_000 ||
      !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(comprovativo.type)) {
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
        rendimentoMensal: form.rendimentoMensal ? Number(form.rendimentoMensal) : undefined,
        comprovativoTipo: form.comprovativoTipo,
        comprovativoNumero: form.comprovativoNumero,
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

        <fieldset className="grid gap-4 rounded-xl border border-border bg-muted/30 p-4">
          <legend className="flex items-center gap-2 px-1 text-sm font-medium">
            <IdCardIcon className="size-4 text-primary" /> Documentos
          </legend>
          <p className="text-xs text-muted-foreground">Selecione cada tipo para anexar a identificação e um comprovativo de trabalho ou rendimento.</p>
          <div className="grid gap-1.5">
            <Label htmlFor="reg-doc-tipo">Tipo de documento</Label>
            <SelectNative id="reg-doc-tipo" value={selectedDocument} onChange={(e) => {
              const type = e.target.value as typeof selectedDocument
              setSelectedDocument(type)
              if (type === 'BILHETE_IDENTIDADE' || type === 'PASSAPORTE') {
                if (form.documento_tipo !== type) {
                  set('documento_tipo', type)
                  set('documento_numero', '')
                  setDocumentoFrente(null)
                  setDocumentoVerso(null)
                }
              } else if (form.comprovativoTipo !== type) {
                set('comprovativoTipo', type)
                set('comprovativoNumero', '')
                setComprovativo(null)
              }
            }}>
              <option value="BILHETE_IDENTIDADE">Bilhete de identidade</option>
              <option value="PASSAPORTE">Passaporte</option>
              <option value="DECLARACAO_TRABALHO">Declaração de trabalho</option>
              <option value="COMPROVATIVO_RENDIMENTOS">Comprovativo de rendimentos</option>
            </SelectNative>
          </div>
          {selectedDocument === 'BILHETE_IDENTIDADE' || selectedDocument === 'PASSAPORTE' ? (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="reg-doc-num">Número de identificação</Label>
                <Input id="reg-doc-num" value={form.documento_numero} onChange={(e) => set('documento_numero', form.documento_tipo === 'BILHETE_IDENTIDADE' ? normalizeDocumentNumber(e.target.value) : e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  pattern={form.documento_tipo === 'BILHETE_IDENTIDADE' ? '[0-9]{9}[A-Z]{2}[0-9]{3}' : '[A-Z0-9]{3,60}'} required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="reg-doc-front">{form.documento_tipo === 'BILHETE_IDENTIDADE' ? 'Frente do BI' : 'Página de identificação do passaporte'}</Label>
                <Input key={selectedDocument} id="reg-doc-front" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setDocumentoFrente(e.target.files?.[0] ?? null)} />
                {documentoFrente && <p className="text-xs text-muted-foreground">{documentoFrente.name}</p>}
              </div>
              {form.documento_tipo === 'BILHETE_IDENTIDADE' && <div className="grid gap-1.5">
                <Label htmlFor="reg-doc-back">Verso do BI</Label>
                <Input id="reg-doc-back" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setDocumentoVerso(e.target.files?.[0] ?? null)} />
                {documentoVerso && <p className="text-xs text-muted-foreground">{documentoVerso.name}</p>}
              </div>}
            </>
          ) : (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="reg-proof-number">Número do comprovativo</Label>
                <Input id="reg-proof-number" value={form.comprovativoNumero} onChange={(e) => set('comprovativoNumero', normalizeDocumentNumber(e.target.value))}
                  placeholder="007410994LA046" pattern="[0-9]{9}[A-Z]{2}[0-9]{3}" maxLength={14} required />
                <p className="text-xs text-muted-foreground">9 dígitos, 2 letras e 3 dígitos.</p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="reg-proof-file">{selectedDocument === 'DECLARACAO_TRABALHO' ? 'Anexar declaração de trabalho' : 'Anexar comprovativo de rendimentos'}</Label>
                <Input key={selectedDocument} id="reg-proof-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setComprovativo(e.target.files?.[0] ?? null)} />
                {comprovativo && <p className="text-xs text-muted-foreground">{comprovativo.name}</p>}
              </div>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            Identificação {documentoFrente && (form.documento_tipo !== 'BILHETE_IDENTIDADE' || documentoVerso) ? '· anexada' : '· por anexar'}.
            {' '}Comprovativo {comprovativo ? '· anexado' : '· por anexar'}.
          </p>
          <p className="text-xs text-muted-foreground">Imagens até 5 MB. Comprovativos também aceitam PDF.</p>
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
