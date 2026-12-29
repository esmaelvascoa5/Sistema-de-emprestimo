import Link from 'next/link'
import {
  AlarmClockIcon,
  ArrowRightIcon,
  BanknoteIcon,
  CalendarClockIcon,
  ChevronRightIcon,
  FileSignatureIcon,
  FileTextIcon,
  GaugeIcon,
  HandshakeIcon,
  IdCardIcon,
  TrendingUpIcon,
} from 'lucide-react'
import { requireAdmin } from '@/lib/session'
import { getDashboardData } from '@/lib/queries/dashboard'
import { getShellData } from '@/lib/queries/shell'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/stat-card'
import { StatusBadge } from '@/components/status-badge'
import { BarList } from '@/components/bar-list'
import { HeroSparkline } from '@/components/charts/hero-sparkline'
import { MonthlyFlowChart } from '@/components/charts/monthly-flow-chart'
import { PortfolioDonut } from '@/components/charts/portfolio-donut'
import { Button } from '@/components/ui/button'
import { formatDate, formatKz, formatKzCompact, formatPercent, initials } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Visão geral' }

export default async function DashboardPage() {
  const admin = await requireAdmin()
  const [data, shell] = await Promise.all([getDashboardData(), getShellData(admin.id)])
  const k = data.kpis

  const variacaoDesembolso =
    k.desembolsadoMesAnterior > 0
      ? ((k.desembolsadoMes - k.desembolsadoMesAnterior) / k.desembolsadoMesAnterior) * 100
      : k.desembolsadoMes > 0
        ? 100
        : 0
  const variacaoUtilizadores =
    k.novos30dAnterior > 0 ? ((k.novos30d - k.novos30dAnterior) / k.novos30dAnterior) * 100 : k.novos30d > 0 ? 100 : 0

  const acoesPendentes = [
    { href: '/pedidos', label: 'Pedidos por analisar', count: shell.counts.pedidos, icon: FileTextIcon, tone: 'warn' as const },
    { href: '/propostas', label: 'Propostas pendentes', count: shell.counts.propostas, icon: HandshakeIcon, tone: 'warn' as const },
    { href: '/pagamentos', label: 'Pagamentos por confirmar', count: shell.counts.pagamentos, icon: BanknoteIcon, tone: 'warn' as const },
    { href: '/documentos', label: 'Documentos por validar', count: shell.counts.documentos, icon: IdCardIcon, tone: 'warn' as const },
    { href: '/atrasos', label: 'Parcelas em atraso', count: shell.counts.atrasos, icon: AlarmClockIcon, tone: 'bad' as const },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Painel de controlo"
        title={`Bom trabalho, ${admin.name}.`}
        description="Leitura em tempo real da carteira de crédito colaborativo — desembolsos, reembolsos, cobrança e risco."
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<Link href="/relatorios" />}>
              Relatórios
            </Button>
            <Button nativeButton={false} render={<Link href="/pedidos" />}>
              Rever pedidos
              <ArrowRightIcon className="size-4" />
            </Button>
          </>
        }
      />

      {/* Signature panel: live ledger */}
      <section
        aria-label="Resumo do capital em circulação"
        className="relative overflow-hidden rounded-2xl border border-ink-line bg-ink text-ink-foreground"
      >
        <div className="ledger-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:linear-gradient(to_left,black,transparent_85%)]" />
        <div className="relative grid grid-cols-1 gap-8 p-6 lg:grid-cols-[1.05fr_1fr] lg:p-8">
          <div className="flex flex-col justify-between gap-6">
            <div>
              <p className="font-mono text-[11px] tracking-widest text-primary uppercase">
                Capital em circulação
              </p>
              <p className="mt-3 font-display text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                {formatKz(k.emCirculacao)}
              </p>
              <p className="mt-2.5 text-sm text-ink-muted">
                {k.contratosAtivos} {k.contratosAtivos === 1 ? 'contrato ativo' : 'contratos ativos'} ·{' '}
                {k.contratosTotal} emitidos desde o início da plataforma
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-4 border-t border-ink-line pt-5">
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-ink-muted uppercase">Reembolsado</dt>
                <dd className="mt-1.5 font-display text-lg font-semibold tabular-nums">
                  {formatKzCompact(k.reembolsado)}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-ink-muted uppercase">Juros ganhos</dt>
                <dd className="mt-1.5 font-display text-lg font-semibold tabular-nums">
                  {formatKzCompact(k.jurosGanhos)}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-widest text-ink-muted uppercase">Em atraso</dt>
                <dd
                  className={cn(
                    'mt-1.5 font-display text-lg font-semibold tabular-nums',
                    k.emAtraso > 0 ? 'text-destructive' : 'text-ink-foreground',
                  )}
                >
                  {formatKzCompact(k.emAtraso)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex min-w-0 flex-col justify-end">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] tracking-widest text-ink-muted uppercase">
                Fluxo de tesouraria · 12 meses
              </p>
              <div className="flex items-center gap-4 text-[11px] text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full bg-primary" />
                  Desembolsado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full bg-chart-2" />
                  Recebido
                </span>
              </div>
            </div>
            <HeroSparkline data={data.mensal} />
          </div>
        </div>
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pedidos por analisar"
          value={String(k.pedidosPendentes)}
          hint={`${formatKzCompact(k.pedidosPendentesValor)} solicitados`}
          icon={FileTextIcon}
        />
        <StatCard
          label="Pagamentos por confirmar"
          value={String(k.pagamentosPendentes)}
          hint={`${formatKzCompact(k.pagamentosPendentesValor)} em validação`}
          icon={BanknoteIcon}
        />
        <StatCard
          label="Taxa de cumprimento"
          value={formatPercent(k.taxaCumprimento, 1)}
          hint={`${k.parcelasPagas} pagas · ${k.parcelasVencidas} vencidas`}
          icon={GaugeIcon}
          tone={k.taxaCumprimento < 80 ? 'danger' : 'primary'}
        />
        <StatCard
          label="Desembolsado este mês"
          value={formatKzCompact(k.desembolsadoMes)}
          icon={TrendingUpIcon}
          delta={{
            value:
              variacaoDesembolso === 0
                ? 'Sem variação'
                : `${variacaoDesembolso > 0 ? '+' : ''}${formatPercent(variacaoDesembolso, 0)} vs. mês anterior`,
            direction: variacaoDesembolso > 0 ? 'up' : variacaoDesembolso < 0 ? 'down' : 'flat',
            good: variacaoDesembolso >= 0,
          }}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold">Execução mensal</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Crédito desembolsado vs. reembolsos confirmados nos últimos 12 meses
              </p>
            </div>
            <StatusBadge status="CONFIRMADO" label="Dados em tempo real" tone="ok" />
          </div>
          <MonthlyFlowChart data={data.mensal} />
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3">
            <h2 className="font-display text-base font-semibold">Carteira por estado</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Valor contratado por situação do contrato</p>
          </div>
          <PortfolioDonut data={data.estados} />
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="overflow-hidden rounded-xl border border-border bg-card lg:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold">Pedidos recentes</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Últimos pedidos submetidos à plataforma</p>
            </div>
            <Link href="/pedidos" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Ver todos <ChevronRightIcon className="size-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-2.5 font-medium">Requerente</th>
                  <th className="px-3 py-2.5 font-medium">Finalidade</th>
                  <th className="px-3 py-2.5 text-right font-medium">Montante</th>
                  <th className="px-5 py-2.5 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.pedidos.map((p) => (
                  <tr key={p.id} className="border-b border-border/60 last:border-b-0 hover:bg-muted/40">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-display text-[10px] font-semibold text-muted-foreground">
                          {initials(p.name, p.sobrenome)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium whitespace-nowrap">
                            {p.name} {p.sobrenome.split(' ')[0]}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">{formatDate(p.data_solicitada)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[170px] truncate px-3 py-2.5 text-sm text-muted-foreground">{p.finalidade}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                      {formatKzCompact(p.valor_solicitado)}
                    </td>
                    <td className="px-5 py-2.5">
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-base font-semibold">Ações pendentes</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Fila de trabalho da administração</p>
          </div>
          <ul className="divide-y divide-border/70">
            {acoesPendentes.map(({ href, label, count, icon: Icon, tone }) => (
              <li key={href}>
                <Link href={href} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/40">
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-lg border',
                      tone === 'bad'
                        ? 'border-destructive/25 bg-destructive/10 text-destructive'
                        : 'border-border bg-muted text-muted-foreground',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="flex-1 text-sm font-medium">{label}</span>
                  <span
                    className={cn(
                      'inline-flex min-w-6 items-center justify-center rounded-md px-1.5 font-mono text-xs leading-6 font-semibold tabular-nums',
                      count === 0
                        ? 'bg-muted text-muted-foreground'
                        : tone === 'bad'
                          ? 'bg-destructive/15 text-destructive'
                          : 'bg-primary/15 text-primary',
                    )}
                  >
                    {count}
                  </span>
                  <ChevronRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs whitespace-nowrap text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <FileSignatureIcon className="size-3.5 shrink-0" />
              {k.contratosAtivos} ativos
            </span>
            <span className="font-mono tabular-nums">{formatKzCompact(k.emAberto)} em aberto</span>
          </div>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold">Cobrança em atraso</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Maiores atrasos em aberto na carteira</p>
            </div>
            <Link href="/atrasos" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Gerir cobrança <ChevronRightIcon className="size-3.5" />
            </Link>
          </div>
          {data.atrasos.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              Sem parcelas vencidas. A carteira está em dia.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {data.atrasos.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex size-9 shrink-0 flex-col items-center justify-center rounded-lg border border-destructive/25 bg-destructive/10 leading-none text-destructive">
                    <span className="font-display text-sm font-semibold tabular-nums">{a.dias_atraso}</span>
                    <span className="mt-0.5 text-[9px] tracking-wide uppercase">dias</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {a.name} {a.sobrenome.split(' ')[0]}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {a.numero_contrato} · parcela {a.numero_parcelas}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-medium tabular-nums">{formatKz(a.valor_atraso)}</p>
                    <p className="text-[11px] text-destructive">multa {formatKz(a.multa)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-base font-semibold">Próximos vencimentos</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Parcelas com vencimento nos próximos 14 dias</p>
          </div>
          {data.vencimentos.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <CalendarClockIcon className="size-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Nenhuma parcela vence nas próximas duas semanas.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {data.vencimentos.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                    <CalendarClockIcon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {v.name} {v.sobrenome.split(' ')[0]}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {v.numero_contrato} · parcela {v.numero_parcelas}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-medium tabular-nums">{formatKz(v.total)}</p>
                    <p className="text-[11px] text-muted-foreground">{formatDate(v.data_vencimento)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Carteira por província</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Capital contratado por localização do requerente</p>
          <BarList items={data.provincias} formatValue={formatKzCompact} accent="chart-2" emptyText="Sem contratos registados." />
        </section>
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Finalidades mais procuradas</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Valor solicitado acumulado por finalidade</p>
          <BarList items={data.finalidades} formatValue={formatKzCompact} emptyText="Sem pedidos registados." />
        </section>
      </div>

      <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          {k.utilizadoresAtivos} utilizadores ativos · {k.novos30d} novos nos últimos 30 dias (
          {variacaoUtilizadores >= 0 ? '+' : ''}
          {formatPercent(variacaoUtilizadores, 0)})
        </span>
        <span>·</span>
        <span>Atualizado a {formatDate(new Date())}</span>
      </p>
    </>
  )
}
