'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRightIcon, EyeIcon, EyeOffIcon, Loader2Icon } from 'lucide-react'
import { signIn } from '@/lib/auth-client'
import { readTabToken } from '@/components/auth/tab-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [registrationNotice, setRegistrationNotice] = useState(false)
  const [kycNotice, setKycNotice] = useState(false)
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setRegistrationNotice(params.get('registo') === 'pendente')
    setKycNotice(params.get('kyc') === 'pendente')
  }, [])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    setError(null)
    setPending(true)
    let timeoutId: number | undefined
    try {
      const { error: authError } = await Promise.race([
        signIn.email({ email: email.trim(), password, rememberMe: true }),
        new Promise<never>((_, reject) => {
          timeoutId = window.setTimeout(() => reject(new Error('LOGIN_TIMEOUT')), 20000)
        }),
      ])
      if (authError) {
        const code = (authError as { code?: string }).code
        if (code === 'TWO_FACTOR_REQUIRED') {
          setNeedsTwoFactor(true)
          setPending(false)
          return
        }
        setError(
          code === 'FAILED_TO_CREATE_SESSION'
            ? 'A conta aguarda aprovacao KYC/admin ou esta bloqueada. Contacte a administracao.'
            : code === 'INVALID_EMAIL_OR_PASSWORD'
              ? 'Credenciais inválidas. Verifique o e-mail e a palavra-passe.'
              : 'Não foi possível iniciar sessão. Tente novamente.',
        )
        setPending(false)
        return
      }
      const tabToken = readTabToken()
      const sessionResponse = await fetch('/api/auth/get-session', {
        credentials: 'include',
        cache: 'no-store',
        headers: tabToken ? { Authorization: `Bearer ${tabToken}` } : undefined,
      })
      const session = sessionResponse.ok ? await sessionResponse.json() : null
      if (!session?.user) {
        setError('O início de sessão foi aceite, mas o navegador não guardou a sessão. Permita cookies para este site e tente novamente.')
        setPending(false)
        return
      }
      window.location.assign('/')
    } catch {
      setError('Não foi possível iniciar sessão. Tente novamente.')
      setPending(false)
    } finally {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId)
    }
  }

  async function verifySecondFactor() {
    if (pending || twoFactorCode.length !== 6) return
    setPending(true)
    const result = await (await import('@/lib/auth-client')).authClient.twoFactor.verifyTotp({ code: twoFactorCode })
    if (result.error) {
      setError('Código inválido ou expirado. Tente novamente.')
      setPending(false)
      return
    }
    window.location.assign('/')
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-balance text-foreground">
          Entrar na sua conta
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Devedores, credores e administradores entram por aqui e são encaminhados para o seu painel.
          Sessões de contas bloqueadas são recusadas automaticamente.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {registrationNotice && (
          <p role="status" className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-foreground">
            Registo recebido. Aguarde a validação KYC e a aprovação da administração antes de iniciar sessão.
          </p>
        )}
        {kycNotice && (
          <p role="status" className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-foreground">
            Recebemos as imagens. A conta permanece pendente até à nova validação do administrador.
          </p>
        )}
        {needsTwoFactor ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="login-totp">Código da aplicação autenticadora</Label>
            <Input id="login-totp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={twoFactorCode} onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))} />
            <Button type="button" onClick={() => void verifySecondFactor()} disabled={pending || twoFactorCode.length !== 6}>{pending ? 'A verificar…' : 'Verificar código'}</Button>
          </div>
        ) : <>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nome@kixikila.ao"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-10 bg-background"
          />
        </div>
        </>}

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Palavra-passe</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-10 bg-background pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {!needsTwoFactor && <Button type="submit" size="lg" className="h-10 w-full text-sm" disabled={pending}>
          {pending ? <Loader2Icon className="size-4 animate-spin" /> : null}
          {pending ? 'A autenticar…' : 'Iniciar sessão'}
          {!pending && <ArrowRightIcon className="size-4" />}
        </Button>}
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        Ainda não tem conta?{' '}
        <Link href="/registar" className="font-medium text-primary underline-offset-4 hover:underline">
          Criar conta de devedor ou credor
        </Link>
      </p>
    </div>
  )
}
