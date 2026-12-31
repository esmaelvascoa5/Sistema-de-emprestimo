import Link from 'next/link'
import { ArrowRightIcon, BanknoteIcon, CalendarClockIcon, FileSignatureIcon, FileTextIcon, HandshakeIcon } from 'lucide-react'
import { requireDevedor } from '@/lib/session'
import {
  getDevedorContratos,
  getDevedorPedidos,
  getDevedorResumo,
  getUserNotifications,
} from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/portal/stat-card'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { formatDate, formatDateTime, formatKz } from '@/lib/format'

export default async function DevedorHomePage() {
  const me = await requireDevedor()
  const [resumo, pedidos, contratos, notificacoes] = await Promise.all([
    getDevedorResumo(me.id),
    getDevedorPedidos(me.id),
    getDevedorContratos(me.id),
    getUserNotifications(me.id),
  ])

  const pedidosRecentes = pedidos.slice(0, 4)
  const contratosAtivos = contratos.filter((c) => c.status === 'ATIVO' || c.status === 'EM_ATRASO' || c.status === 'EM_INCUMPRIMENTO').slice(0, 3)
  const semAtividade = pedidos.length === 0 && contratos.length === 0

  return (
    <>
      <PageHeader
        eyebrow="Painel do devedor"
        title={`Olá, ${me.name}`}
        description="Acompanhe os seus pedidos de empréstimo, propostas recebidas, contratos e pagamentos."
        actions={
          <Button nativeButton={false} render={<Link href="/devedor/pedidos" />}>
            <FileTextIcon className="size-4" />
            Novo pedido
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pedidos em aberto"
          value={resumo.pedidos_ativos}
          hint={resumo.pedidos_ativos > 0 ? `${formatKz(resumo.valor_pedido_ativo)} em pedidos ativos` : 'Sem pedidos em análise'}
          icon={<FileTextIcon className="size-3.5" />}
        />
        <StatCard
          label="Propostas pendentes"
          value={resumo.propostas_pendentes}
          hint={resumo.propostas_pendentes > 0 ? 'Aguardam a sua decisão' : 'Sem propostas por responder'}
          icon={<HandshakeIcon className="size-3.5" />}
          tone={resumo.propostas_pendentes > 0 ? 'primary' : 'default'}
        />
        <StatCard
          label="Contratos ativos"
          value={resumo.contratos_ativos}
          hint={`${formatKz(resumo.total_pago)} já pagos`}
          icon={<FileSignatureIcon className="size-3.5" />}
        />
        <StatCard
          label="Saldo em dívida"
          value={formatKz(resumo.total_em_divida)}
          hint="Capital, juros e multas por liquidar"
          icon={<BanknoteIcon className="size-3.5" />}
          tone={resumo.total_em_divida > 0 ? 'bad' : 'default'}
        />
      </div>

      {semAtividade ? (
        <section className="mt-6 rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <FileTextIcon className="size-5" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold">Comece por submeter um pedido de empréstimo</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
            Indique o montante, a finalidade e o número de prestações. Os credores registados podem apresentar
            propostas e você escolhe a melhor.
          </p>
          <Button className="mt-5" nativeButton={false} render={<Link href="/devedor/pedidos" />}>
            Submeter pedido
            <ArrowRightIcon className="size-4" />
          </Button>
        </section>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold">
                <CalendarClockIcon className="size-4 text-primary" />
                Próxima prestação
              </h2>
            </div>
            {resumo.proxima_parcela_data ? (
              <>
                <p className="mt-4 font-display text-2xl font-semibold tabular-nums">
                  {formatKz(resumo.proxima_parcela_valor ?? 0)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Vence a {formatDate(resumo.proxima_parcela_data)}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  nativeButton={false}
                  render={<Link href="/devedor/contratos" />}
                >
                  Ver contratos
                  <ArrowRightIcon className="size-3.5" />
                </Button>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Não tem prestações em aberto de momento.</p>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold">
                <HandshakeIcon className="size-4 text-primary" />
                Propostas recebidas
              </h2>
              <Button
                variant="ghost"
                size="xs"
                nativeButton={false}
                render={<Link href="/devedor/propostas" />}
              >
                Ver todas
                <ArrowRightIcon className="size-3.5" />
              </Button>
            </div>
            {resumo.propostas_pendentes > 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Tem <span className="font-semibold text-foreground">{resumo.propostas_pendentes}</span>{' '}
                {resumo.propostas_pendentes === 1 ? 'proposta pendente' : 'propostas pendentes'} à espera de resposta.
                Aceite uma proposta para gerar automaticamente o contrato e o plano de prestações.
              </p>
            ) : (
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Sem propostas pendentes. Assim que um credor apresentar uma proposta aos seus pedidos, será notificado.
              </p>
            )}
          </section>
        </div>
      )}

      {!semAtividade && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <h2 className="font-display text-base font-semibold">Pedidos recentes</h2>
              <Button variant="ghost" size="xs" nativeButton={false} render={<Link href="/devedor/pedidos" />}>
                Ver todos
              </Button>
            </div>
            {pedidosRecentes.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">Ainda não submeteu pedidos.</p>
            ) : (
              <ul className="divide-y divide-border">
                {pedidosRecentes.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.finalidade}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        N.º {String(p.id).padStart(4, '0')} · {formatDate(p.data_solicitada)} · {formatKz(p.valor_solicitado)}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <h2 className="font-display text-base font-semibold">Atividade recente</h2>
              <Button variant="ghost" size="xs" nativeButton={false} render={<Link href="/devedor/notificacoes" />}>
                Notificações
              </Button>
            </div>
            {notificacoes.length === 0 && contratosAtivos.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">Sem atividade recente.</p>
            ) : (
              <ul className="divide-y divide-border">
                {contratosAtivos.map((c) => (
                  <li key={`c-${c.id}`} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        Contrato {c.numero_contrato}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {c.pagas}/{c.quantidade_parcelas} prestações pagas · {formatKz(c.valor_emprestimo)}
                      </p>
                    </div>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
                {notificacoes.slice(0, 3).map((n) => (
                  <li key={`n-${n.id}`} className="px-5 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-medium">{n.titulo}</p>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {formatDateTime(n.data_criacao)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.mensagem}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  )
}
