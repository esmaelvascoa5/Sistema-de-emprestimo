import { requireCredor } from '@/lib/session'
import { CreditorTransferDestination } from '@/components/portal/creditor-transfer-destination'
import { getCredorContratos } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { formatDate, formatKz, formatPercent, fullName } from '@/lib/format'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export const metadata = { title: 'Investimentos' }

export default async function CredorContratosPage() {
  const me = await requireCredor()
  const contratos = await getCredorContratos(me.id)
  const totalReceber = contratos.reduce((acc, c) => acc + c.meu_receber, 0)
  const totalRecebido = contratos.reduce((acc, c) => acc + c.meu_recebido, 0)

  return (
    <>
      <PageHeader
        eyebrow="Painel do credor"
        title="Investimentos"
        description={`${contratos.length} ${contratos.length === 1 ? 'contrato financiado' : 'contratos financiados'} · ${formatKz(totalRecebido)} recebidos de ${formatKz(totalReceber)} esperados.`}
      />

      {contratos.length === 0 ? (
        <EmptyState
          title="Ainda não tem investimentos"
          description="Quando um devedor aceitar uma das suas propostas, o contrato e o plano de reembolsos aparecem aqui."
          action={
            <Button size="sm" nativeButton={false} render={<Link href="/credor/pedidos" />}>
              Explorar oportunidades
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {contratos.map((c) => {
            const progresso = c.n_parcelas ? (c.pagas / c.n_parcelas) * 100 : 0
            const retorno = c.meu_contribuido > 0 ? (c.meu_recebido / c.meu_contribuido) * 100 : 0
            return (
              <li key={c.id} className="rounded-xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold">Contrato {c.numero_contrato}</h2>
                      <StatusBadge status={c.status} />
                      <StatusBadge status={c.minha_participacao} dot={false} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Devedor {fullName({ name: c.devedor_nome, sobrenome: c.devedor_sobrenome })} · formalizado a{' '}
                      {formatDate(c.data_contrato)} · {formatKz(c.valor_emprestimo)} a {formatPercent(c.taxa_juros, 2)}
                      /mês em {c.quantidade_parcelas}x de {formatKz(c.valor_parcela)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums">{formatKz(c.meu_recebido)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      recebidos de {formatKz(c.meu_receber)} ({formatPercent(retorno, 0)} do capital)
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                      A minha participação
                    </dt>
                    <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatPercent(c.meu_percentual, 0)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Contribuído</dt>
                    <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(c.meu_contribuido)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">A receber</dt>
                    <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{formatKz(c.meu_receber)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                      Próximo vencimento
                    </dt>
                    <dd className="mt-1 text-sm font-medium">{formatDate(c.proximo_vencimento)}</dd>
                  </div>
                </dl>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {c.pagas}/{c.n_parcelas} prestações pagas pelo devedor
                    </span>
                    {c.vencidas > 0 && (
                      <span className="font-medium text-destructive">
                        {c.vencidas} {c.vencidas === 1 ? 'prestação vencida' : 'prestações vencidas'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${progresso}%` }} />
                  </div>
                </div>
                {['ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO', 'EM_RENEGOCIACAO'].includes(c.status) && <CreditorTransferDestination contratoId={c.id} />}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
