'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRightIcon, EyeIcon, EyeOffIcon, Loader2Icon } from 'lucide-react'
import { authClient, signIn } from '@/lib/auth-client'
import { publishTabToken, readTabToken } from '@/components/auth/tab-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const PENDING_ACCOUNT_MESSAGE =
  'A conta aguarda aprovacao KYC/admin ou esta bloqueada. Contacte a administracao.'

function oauthErrorMessage(code: string) {
  switch (code) {
    case 'access_denied':
      return 'Início de sessão com o Google cancelado.'
    case 'signup_disabled':
      return 'Não existe nenhuma conta com este e-mail do Google. Contacte a administração para criar a conta.'
    case 'account_not_linked':
    case 'unable_to_link_account':
    case 'email_does_not_match':
      return 'Não foi possível associar esta conta Google a nenhuma conta existente. Confirme se usa o mesmo e-mail da conta.'
    case 'email_not_verified':
    case 'email_not_found':
      return 'A conta Google não devolveu um e-mail verificado válido.'
    case 'unable_to_create_session':
    case 'failed_to_create_session':
      return PENDING_ACCOUNT_MESSAGE
    default:
      return 'Não foi possível concluir o início de sessão com o Google. Tente novamente.'
  }
}

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.63H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.98-3.09Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.63l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  )
}

export function LoginForm({ googleEnabled = false }: { googleEnabled?: boolean }) {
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
    const oauthError = params.get('error')
    if (oauthError) setError(oauthErrorMessage(oauthError))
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
            ? PENDING_ACCOUNT_MESSAGE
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

  async function handleGoogle() {
    if (pending || !googleEnabled) return
    setError(null)
    setPending(true)
    // A tab token from a previous account would shadow the cookie session the
    // OAuth callback is about to set.
    publishTabToken(null)
    try {
      const { error: authError } = await signIn.social({
        provider: 'google',
        callbackURL: '/',
        errorCallbackURL: '/entrar',
      })
      if (authError) {
        setError(oauthErrorMessage((authError as { code?: string }).code ?? ''))
        setPending(false)
      }
    } catch {
      setError('Não foi possível contactar o Google. Tente novamente.')
      setPending(false)
    }
  }

  async function verifySecondFactor() {
    if (pending || twoFactorCode.length !== 6) return
    setPending(true)
    const result = await authClient.twoFactor.verifyTotp({ code: twoFactorCode })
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
        ) : (
          <>
            {googleEnabled && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-10 w-full gap-2 text-sm"
                  onClick={() => void handleGoogle()}
                  disabled={pending}
                >
                  <GoogleGlyph />
                  Entrar com o Google
                </Button>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  ou com e-mail
                  <span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}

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
          </>
        )}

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
