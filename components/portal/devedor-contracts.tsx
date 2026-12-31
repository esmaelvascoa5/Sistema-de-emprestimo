'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { BanknoteIcon, CalendarClockIcon, FileSignatureIcon, Loader2Icon, MessageSquareWarningIcon } from 'lucide-react'
import { sweetAlert as toast } from '@/components/sweet-alert'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SelectNative } from '@/components/select-native'
import { getCreditorExpressAccounts, lookupCreditorIban, lookupInternalCreditorIban, payOwnInstallment, requestRestructuring } from '@/app/actions/devedor'
import { quotePaymentExtension, requestPaymentExtension } from '@/app/actions/extensions'
import { formatDate, formatKz, formatPercent, fullName } from '@/lib/format'
import type { ContratoPortal, ParcelaPortal } from '@/lib/queries/portal'

const METODOS = ['INTERNO', 'TRANSFERENCIA', 'MULTICAIXA', 'EXPRESS', 'DINHEIRO', 'CHEQUE'] as const

const emFalta = (p: ParcelaPortal) =>
  Math.max(0, Math.round((p.valor_principal + p.valor_juros + p.valor_multa - p.valor_pago - p.valor_pendente) * 100) / 100)

const todayLuanda = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(new Date())

export function DevedorContracts({
  contratos,
  parcelas,
}: {
  contratos: ContratoPortal[]
  parcelas: ParcelaPortal[]
}) {
  const [target, setTarget] = React.useState<{ contrato: ContratoPortal; parcela: ParcelaPortal } | null>(null)
  const [restructureTarget, setRestructureTarget] = React.useState<ContratoPortal | null>(null)
  const [extensionTarget, setExtensionTarget] = React.useState<ParcelaPortal | null>(null)

  if (contratos.length === 0) {
    return (
      <EmptyState
        title="Ainda não tem contratos"
        description="Os contratos são criados automaticamente quando aceita uma proposta de um credor."
      />
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-5">
        {contratos.map((c) => {
          const doContrato = parcelas.filter((p) => p.contrato_emprestimo_id === c.id)
          const pagas = doContrato.filter((p) => p.status === 'PAGA').length
          const emAberto = doContrato.filter((p) => p.status !== 'PAGA')
          const progresso = doContrato.length ? (pagas / doContrato.length) * 100 : 0
          const podePagar = c.status === 'ATIVO' || c.status === 'EM_ATRASO' || c.status === 'EM_INCUMPRIMENTO' || c.status === 'EM_RENEGOCIACAO'

          return (
            <li key={c.id} className="rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-semibold">Contrato {c.numero_contrato}</h2>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Credor {fullName({ name: c.contraparte_nome, sobrenome: c.contraparte_sobrenome })} ·{' '}
                    {formatKz(c.valor_emprestimo)} a {formatPercent(c.taxa_juros, 2)}/mês em {c.quantidade_parcelas}{' '}
                    {c.quantidade_parcelas === 1 ? 'prestação' : 'prestações'} de {formatKz(c.valor_parcela)}
                  </p>
                </div>
                <div className="min-w-44 text-left sm:text-right">
                  <p className="text-xs text-muted-foreground">
                    Pago {formatKz(c.pago)} de {formatKz(c.total_devido)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums">
                    {pagas}/{doContrato.length} prestações
                  </p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${progresso}%` }} />
                  </div>
                  {podePagar && (
                    <Button className="mt-2" size="xs" variant="outline" onClick={() => setRestructureTarget(c)}>
                      <MessageSquareWarningIcon className="size-3.5" />
                      Pedir revisão do plano
                    </Button>
                  )}
                </div>
              </div>

              {c.contas_credor.some((conta) => conta.iban || conta.express) && (
                <section className="px-5 py-4">
                  <h3 className="text-sm font-semibold">Dados de pagamento do credor</h3>
                  <ul className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {c.contas_credor.filter((conta) => conta.iban || conta.express).map((conta) => (
                      <li key={conta.id} className="min-w-0">
                        <span className="text-sm font-medium">{conta.banco}</span>
                        <dl className="mt-1 grid gap-1">
                          {conta.iban && <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">IBAN</dt>
                            <dd className="break-words font-mono text-sm tabular-nums">{conta.iban.replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim()}</dd>
                          </div>}
                          {conta.express && <div>
                            <dt className="text-xs text-muted-foreground">Multicaixa Express</dt>
                            <dd className="font-mono text-sm tabular-nums">{conta.express}</dd>
                          </div>}
                        </dl>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                      <th className="px-5 py-2.5 font-medium">N.º</th>
                      <th className="px-3 py-2.5 font-medium">Vencimento</th>
                      <th className="px-3 py-2.5 text-right font-medium">Prestação</th>
                      <th className="px-3 py-2.5 text-right font-medium">Pago</th>
                      <th className="px-3 py-2.5 font-medium">Estado</th>
                      <th className="px-5 py-2.5 text-right font-medium">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {emAberto.map((p) => {
                      const falta = emFalta(p)
                      return (
                        <tr key={p.id} className={p.status === 'VENCIDA' ? 'bg-destructive/5' : undefined}>
                          <td className="px-5 py-2.5 font-mono text-xs tabular-nums">{p.numero_parcelas}</td>
                          <td className="px-3 py-2.5 text-xs whitespace-nowrap">{formatDate(p.data_vencimento)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                            {formatKz(p.valor_principal + p.valor_juros + p.valor_multa)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">{formatKz(p.valor_pago)}</td>
                          <td className="px-3 py-2.5">
                            <StatusBadge status={p.status} />
                          </td>
                          <td className="px-5 py-2.5 text-right">
                            {falta > 0 && p.status !== 'PAGA' && podePagar ? (
                              <div className="flex justify-end gap-1.5">
                                <Button size="xs" variant="outline" onClick={() => setTarget({ contrato: c, parcela: p })}>
                                  <BanknoteIcon className="size-3.5" />Pagar {formatKz(falta)}
                                </Button>
                                {p.data_vencimento.slice(0, 10) <= todayLuanda() && <Button size="xs" variant="outline" onClick={() => setExtensionTarget(p)}>
                                  <CalendarClockIcon className="size-3.5" />Pedir extensão
                                </Button>}
                              </div>
                            ) : p.status !== 'PAGA' && p.valor_pendente > 0 ? (
                              <span className="text-xs text-muted-foreground">A aguardar confirmação</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {emAberto.length === 0 && doContrato.length > 0 && (
                <p className="border-t border-border bg-emerald-500/5 px-5 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  Todas as prestações deste contrato estão pagas.
                </p>
              )}

              <div className="flex items-center gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
                <FileSignatureIcon className="size-3.5" />
                Contrato celebrado a {formatDate(c.data_contrato)}
                {c.proximo_vencimento ? ` · próximo vencimento a ${formatDate(c.proximo_vencimento)}` : ''}
              </div>
            </li>
          )
        })}
      </ul>

      {target && (
        <PayDialog
          key={target.parcela.id}
          contrato={target.contrato}
          parcela={target.parcela}
          onClose={() => setTarget(null)}
        />
      )}
      {restructureTarget && (
        <RestructuringDialog
          key={restructureTarget.id}
          contrato={restructureTarget}
          onClose={() => setRestructureTarget(null)}
        />
      )}
      {extensionTarget && <ExtensionDialog parcela={extensionTarget} onClose={() => setExtensionTarget(null)} />}
    </>
  )
}

function ExtensionDialog({ parcela, onClose }: { parcela: ParcelaPortal; onClose: () => void }) {
  const router = useRouter()
  const [data, setData] = React.useState('')
  const [motivo, setMotivo] = React.useState('')
  const [pending, setPending] = React.useState(false)
  const [quoting, setQuoting] = React.useState(false)
  const [quoteError, setQuoteError] = React.useState('')
  const [quote, setQuote] = React.useState<{ date: string; fee: number; days: number; weeks: number; requestedPercent: number; requestedFee: number; agreed: boolean; outstanding: number; projectedTotal: number; total: number } | null>(null)
  React.useEffect(() => {
    let active = true
    setQuote(null)
    setQuoteError('')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { setQuoting(false); return }
    setQuoting(true)
    void quotePaymentExtension({ parcelaId: parcela.id, dataSolicitada: data }).then((result) => {
      if (!active) return
      if (!result.ok) { setQuoteError(result.error); return }
      setQuote({ date: data, fee: result.fee, days: result.days, weeks: result.weeks, requestedPercent: result.requestedPercent, requestedFee: result.requestedFee, agreed: result.agreed, outstanding: result.outstanding, projectedTotal: result.projectedTotal, total: result.total })
    }).catch(() => { if (active) setQuoteError('Não foi possível calcular o custo.') })
      .finally(() => { if (active) setQuoting(false) })
    return () => { active = false }
  }, [data, parcela.id])
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await requestPaymentExtension({ parcelaId: parcela.id, dataSolicitada: data, motivo })
      if (result.ok) { toast.success(result.message); onClose(); router.refresh() } else toast.error(result.error)
    } catch { toast.error('Não foi possível enviar o pedido de extensão.') } finally { setPending(false) }
  }
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent>
    <DialogHeader><DialogTitle>Pedir extensão do vencimento</DialogTitle><DialogDescription>O credor irá decidir se aceita a nova data. Se recusar, receberá a resposta no sistema.</DialogDescription></DialogHeader>
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5"><Label htmlFor="extension-date">Nova data pretendida</Label><Input id="extension-date" type="date" min={tomorrow} required value={data} onChange={(e) => { setData(e.target.value); setQuote(null) }} /></div>
      {quoting && <p role="status" className="text-sm text-muted-foreground">A calcular o novo total...</p>}
      {quoteError && <p role="alert" className="text-sm text-destructive">{quoteError}</p>}
      {quote?.date === data && <div role="status" className="space-y-1 text-sm">
        <p>Dias adicionais: {quote.days} · Semanas iniciadas: {quote.weeks}</p>
        <p>Valor em dívida: {formatKz(quote.outstanding, true)}</p>
        <p>Encargo semanal calculado: {quote.requestedPercent}% · {formatKz(quote.requestedFee, true)}</p>
        <p className="font-medium">Total projetado a 2% por semana: {formatKz(quote.projectedTotal, true)}</p>
        {!quote.agreed && <p>Sem acordo semanal registado, não se aplica encargo de extensão.</p>}
        <p>Encargo aplicado com limite de 2% da prestação, incluindo multas existentes: {formatKz(quote.fee, true)}</p>
        <p className="font-semibold">Total a pagar com o limite de mora: {formatKz(quote.total, true)}</p>
      </div>}
      <div className="space-y-1.5"><Label htmlFor="extension-reason">Motivo</Label><Textarea id="extension-reason" required minLength={10} maxLength={1000} rows={4} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
      <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={pending || quote?.date !== data || !data || motivo.trim().length < 10}>Enviar ao credor</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>
}

function RestructuringDialog({ contrato, onClose }: { contrato: ContratoPortal; onClose: () => void }) {
  const router = useRouter()
  const [motivo, setMotivo] = React.useState('')
  const [pending, setPending] = React.useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    try {
      const result = await requestRestructuring({ contratoId: contrato.id, motivo })
      if (result.ok) {
        toast.success(result.message ?? 'Pedido enviado.')
        onClose()
        router.refresh()
      } else toast.error(result.error)
    } catch {
      toast.error('Não foi possível enviar o pedido. Tente novamente.')
    } finally { setPending(false) }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pedir revisão do plano</DialogTitle>
          <DialogDescription>
            Explique a dificuldade e sugira uma data ou prestação que consiga cumprir. O pedido não altera o contrato até ser analisado e aceite.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="restructure-reason">Motivo e proposta</Label>
            <Textarea id="restructure-reason" value={motivo} onChange={(event) => setMotivo(event.target.value)} minLength={20} maxLength={1000} required rows={5} placeholder="Descreva a situação e como poderá pagar…" />
            <p className="text-xs text-muted-foreground">Contrato {contrato.numero_contrato} · {motivo.length}/1000</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Voltar</Button>
            <Button type="submit" disabled={pending || motivo.trim().length < 20}>
              {pending && <Loader2Icon className="size-4 animate-spin" />}Enviar pedido
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function PayDialog({
  contrato,
  parcela,
  onClose,
}: {
  contrato: ContratoPortal
  parcela: ParcelaPortal
  onClose: () => void
}) {
  const router = useRouter()
  const falta = emFalta(parcela)
  const [valor, setValor] = React.useState(String(falta))
  const [metodo, setMetodo] = React.useState<(typeof METODOS)[number]>('INTERNO')
  const [iban, setIban] = React.useState('')
  const verification = React.useRef(0)
  const [express, setExpress] = React.useState('')
  const [expressAccounts, setExpressAccounts] = React.useState<{ id: number; express: string | null; banco: string }[]>([])
  const [loadingExpress, setLoadingExpress] = React.useState(false)
  const [lookup, setLookup] = React.useState<{ iban: string; titular: string; banco: string } | null>(null)
  const [checkingIban, setCheckingIban] = React.useState(false)
  const [referencia, setReferencia] = React.useState('')
  const [pending, setPending] = React.useState(false)

  async function verifyIban(value = iban) {
    const normalized = value.replace(/\s/g, '').toUpperCase()
    if (!normalized) { toast.error('Indique o IBAN do credor.'); return }
    const attempt = ++verification.current
    setCheckingIban(true)
    setLookup(null)
    try {
      const lookupAccount = metodo === 'INTERNO' ? lookupInternalCreditorIban : lookupCreditorIban
      const result = await lookupAccount({ contratoId: contrato.id, iban: normalized })
      if (attempt !== verification.current) return
      if (result.ok) setLookup({ iban: normalized, titular: result.titular, banco: result.banco })
      else toast.error(result.error)
    } catch {
      if (attempt === verification.current) toast.error('Não foi possível verificar o IBAN.')
    } finally {
      if (attempt === verification.current) setCheckingIban(false)
    }
  }

  React.useEffect(() => {
    if (metodo !== 'EXPRESS') return
    let active = true
    setLoadingExpress(true)
    void getCreditorExpressAccounts({ contratoId: contrato.id })
      .then((result) => {
        if (!active) return
        if (!result.ok) {
          setExpressAccounts([])
          toast.error(result.error)
          return
        }
        setExpressAccounts(result.accounts)
        setExpress(result.accounts.find((account) => account.express === contrato.express_credor)?.express ?? result.accounts[0]?.express ?? '')
      })
      .catch(() => {
        if (active) {
          setExpressAccounts([])
          toast.error('Não foi possível carregar os destinos Express do credor.')
        }
      })
      .finally(() => active && setLoadingExpress(false))
    return () => { active = false }
  }, [metodo, contrato.id, contrato.express_credor])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    const normalizedIban = iban.replaceAll(' ', '').toUpperCase()
    if ((metodo === 'INTERNO' || metodo === 'TRANSFERENCIA') && lookup?.iban !== normalizedIban) {
      toast.error('Verifique primeiro o IBAN do credor.')
      return
    }
    if ((metodo === 'TRANSFERENCIA' || metodo === 'EXPRESS') && referencia.trim().length < 4) {
      toast.error('Indique a referência do pagamento efetuado.')
      return
    }
    setPending(true)
    try {
      const result = await payOwnInstallment({
        contratoId: contrato.id,
        parcelaId: parcela.id,
        valor: Number(valor),
        metodo,
        iban: metodo === 'TRANSFERENCIA' || metodo === 'INTERNO' ? normalizedIban : '',
        express: metodo === 'EXPRESS' ? express : '',
        referencia,
      })
      if (result.ok) {
        toast.success(result.message ?? 'Pagamento registado.')
        onClose()
        router.refresh()
      } else {
        toast.error(result.error)
      }
    } catch (error) {
      console.error('[devedor] Erro ao enviar pagamento:', error)
      toast.error('Não foi possível enviar o pagamento. Tente novamente.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pagar prestação {parcela.numero_parcelas}</DialogTitle>
          <DialogDescription>
            Contrato {contrato.numero_contrato} · vencimento a {formatDate(parcela.data_vencimento)} · em dívida{' '}
            {formatKz(falta)}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pay-valor">Valor a pagar (Kz)</Label>
              <Input
                id="pay-valor"
                type="number"
                inputMode="decimal"
                min={1}
                max={falta}
                step={0.01}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                required
                className="h-9 bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pay-metodo">Método</Label>
              <SelectNative
                id="pay-metodo"
                value={metodo}
                onChange={(e) => {
                  verification.current += 1
                  setCheckingIban(false)
                  setLookup(null)
                  setMetodo(e.target.value as (typeof METODOS)[number])
                }}
              >
                {METODOS.map((m) => (
                  <option key={m} value={m}>
                    {m === 'INTERNO' ? 'Pagamento interno' : m === 'TRANSFERENCIA'
                      ? 'Transferência'
                      : m === 'MULTICAIXA'
                        ? 'Multicaixa'
                        : m === 'EXPRESS'
                          ? 'Express'
                          : m === 'DINHEIRO'
                            ? 'Dinheiro'
                            : 'Cheque'}
                  </option>
                ))}
              </SelectNative>
            </div>
          </div>
          {(metodo === 'TRANSFERENCIA' || metodo === 'INTERNO') && (
            <div className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3">
              <Label htmlFor="pay-iban">IBAN do credor</Label>
              <Input id="pay-iban" value={iban} placeholder="AO..." autoComplete="off" maxLength={35} required
                onChange={(event) => {
                  verification.current += 1
                  setCheckingIban(false)
                  setLookup(null)
                  setIban(event.target.value.toUpperCase())
                }} />
              <Button type="button" variant="outline" onClick={() => void verifyIban()} disabled={!iban.trim() || checkingIban || pending}>
                {checkingIban ? 'A verificar...' : 'Verificar conta'}
              </Button>
              {lookup && lookup.iban === iban.replaceAll(' ', '').toUpperCase() && (
                <p role="status" className="text-xs text-foreground">
                  Titular: <strong>{lookup.titular}</strong> · Banco: <strong>{lookup.banco}</strong>
                </p>
              )}
              <p className="text-xs text-muted-foreground">O IBAN tem de pertencer ao credor associado a este contrato.</p>
              <p className="text-xs text-muted-foreground">{metodo === 'INTERNO' ? 'O credor confirma o registo interno. Nenhum banco será movimentado.' : 'Efetue a transferência no seu banco e registe a referência aqui. O credor confirma a receção no sistema.'}</p>
            </div>
          )}
          {metodo === 'EXPRESS' && (
            <div className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3">
              <Label htmlFor="pay-express">Destino Multicaixa Express do credor</Label>
              <SelectNative id="pay-express" value={express} onChange={(event) => setExpress(event.target.value)} required disabled={loadingExpress || expressAccounts.length === 0}>
                <option value="">{loadingExpress ? 'A carregar destinos…' : 'Selecione um destino registado'}</option>
                {expressAccounts.map((account) => account.express && (
                  <option key={account.id} value={account.express}>{account.express} · {account.banco}</option>
                ))}
              </SelectNative>
              <p className="text-xs text-muted-foreground">Use o número associado à sua conta MCX Express. O pedido ficará pendente até à confirmação do pagamento.</p>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pay-ref">Referência do pagamento {metodo === 'TRANSFERENCIA' || metodo === 'EXPRESS' ? '' : '(opcional)'}</Label>
            <Input
              id="pay-ref"
              value={referencia}
              onChange={(e) => setReferencia(e.target.value)}
              maxLength={60}
              required={metodo === 'TRANSFERENCIA' || metodo === 'EXPRESS'}
              placeholder="N.º de transferência ou comprovativo"
              className="h-9 bg-background"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || ((metodo === 'TRANSFERENCIA' || metodo === 'INTERNO') && (checkingIban || !lookup || lookup.iban !== iban.replace(/\s/g, '').toUpperCase()))}>
              {pending ? <Loader2Icon className="size-4 animate-spin" /> : <BanknoteIcon className="size-4" />}
              {metodo === 'INTERNO' ? 'Enviar para confirmação' : 'Registar pagamento efetuado'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
