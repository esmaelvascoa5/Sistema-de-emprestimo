'use client'

import * as React from 'react'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { sweetAlert as toast } from '@/components/sweet-alert'

export function TwoFactorSettings() {
  const [password, setPassword] = React.useState('')
  const [code, setCode] = React.useState('')
  const [uri, setUri] = React.useState('')
  const [backupCodes, setBackupCodes] = React.useState<string[]>([])
  const [busy, setBusy] = React.useState(false)
  async function begin() {
    setBusy(true)
    const result = await authClient.twoFactor.enable({ password, issuer: 'ESM Credix', method: 'totp' })
    setBusy(false)
    if (result.error) return toast.error(result.error.message)
    if (result.data?.method === 'totp') {
      setUri(result.data.totpURI)
      setBackupCodes(result.data.backupCodes)
    }
  }
  async function verify() {
    setBusy(true)
    const result = await authClient.twoFactor.verifyTotp({ code })
    setBusy(false)
    if (result.error) return toast.error('Código inválido ou expirado.')
    toast.success('Autenticação de dois factores activada.')
    setPassword('')
    setCode('')
  }
  return <section className="rounded-xl border bg-card p-5">
    <h2 className="font-display text-base font-semibold">Autenticação de dois factores</h2>
    <p className="mt-1 text-sm text-muted-foreground">Proteja a conta com uma aplicação autenticadora TOTP. Guarde os códigos de recuperação num local seguro.</p>
    {!uri ? <div className="mt-4 flex max-w-sm items-end gap-2"><div className="flex-1 space-y-1.5"><Label htmlFor="mfa-password">Palavra-passe actual</Label><Input id="mfa-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div><Button disabled={busy || !password} onClick={() => void begin()}>Configurar</Button></div> : <div className="mt-4 space-y-3"><p className="text-sm">Adicione esta chave na sua aplicação autenticadora:</p><code className="block overflow-x-auto rounded bg-muted p-3 text-xs">{uri}</code><div className="flex max-w-sm items-end gap-2"><div className="flex-1 space-y-1.5"><Label htmlFor="mfa-code">Código de 6 dígitos</Label><Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></div><Button disabled={busy || code.length !== 6} onClick={() => void verify()}>Confirmar</Button></div>{backupCodes.length > 0 && <div className="rounded-lg border border-primary/30 bg-primary/5 p-3"><p className="text-sm font-medium">Códigos de recuperação — guarde agora</p><p className="mt-1 text-xs text-muted-foreground">Cada código só pode ser usado uma vez.</p><code className="mt-2 block break-all text-xs">{backupCodes.join(' · ')}</code></div>}</div>}
  </section>
}
