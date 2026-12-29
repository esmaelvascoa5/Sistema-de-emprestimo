import {
  AlarmClockIcon,
  BanknoteIcon,
  LandmarkIcon,
  PercentIcon,
  PiggyBankIcon,
  ScaleIcon,
  WalletIcon,
} from 'lucide-react'
import { requireAdmin } from '@/lib/session'
import { getDashboardData } from '@/lib/queries/dashboard'
import { getReportsExtra } from '@/lib/queries/reports'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/stat-card'
import { BarList } from '@/components/bar-list'
import { ExportCsvButton } from '@/components/export-csv-button'
import { MonthlyFlowChart } from '@/components/charts/monthly-flow-chart'
import { PortfolioDonut } from '@/components/charts/portfolio-donut'
import { formatKz, formatKzCompact, formatPercent, fullName } from '@/lib/format'
import { PrintReportButton } from '@/components/print-report-button'

export const metadata = { title: 'Relatórios' }

export default async function RelatoriosPage() {
  await requireAdmin()
  const [data, extra] = await Promise.all([getDashboardData(), getReportsExtra()])
  const k = data.kpis

  const agingBars = extra.aging.map((b) => ({ name: b.label, value: b.value, count: b.count }))
  const exposicaoTotal = k.emCirculacao + k.emAtraso
  const cobertura = k.emCirculacao > 0 ? (k.reembolsado / k.emCirculacao) * 100 : 0

  return (
    <>
      <PageHeader
        eyebrow="Análise"
        title="Relatórios de carteira"
        description="Indicadores consolidados de crédito concedido, reembolsos, risco de mora e concentração por província, finalidade, banco e credor."
        actions={
          <>
          <PrintReportButton />
          <ExportCsvButton
            filename="kixikila-relatorio-carteira.csv"
            headers={['Dimensão', 'Indicador', 'Contratos/Registos', 'Valor (Kz)']}
            rows={[
              ...extra.provincias.map((p) => ['Província', p.name, p.count, p.value]),
              ...extra.aging.map((a) => ['Aging de atrasos', a.label, a.count, a.value]),
              ...extra.bancos.map((b) => ['Banco (ofertas)', b.nome, b.ofertas, b.valor_ofertado]),
              ...extra.credores.map((c) => ['Credor (contribuído)', fullName(c), c.contratos, c.contribuido]),
            ]}
          />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Crédito concedido (histórico)"
          value={formatKzCompact(k.capitalHistorico)}
          hint={`${k.contratosTotal} contratos emitidos`}
          icon={WalletIcon}
          tone="primary"
        />
        <StatCard
          label="Reembolsos confirmados"
          value={formatKzCompact(k.reembolsado)}
          hint={`${formatPercent(cobertura, 0)} do capital em circulação`}
          icon={BanknoteIcon}
        />
        <StatCard
          label="Margem de juros realizada"
          value={formatKzCompact(k.jurosGanhos)}
          hint="Juros de prestações liquidadas"
          icon={PercentIcon}
        />
        <StatCard
          label="Exposição em atraso"
          value={formatKzCompact(k.emAtraso)}
          hint={`${k.parcelasVencidas} parcelas vencidas`}
          icon={AlarmClockIcon}
          tone={k.emAtraso > 0 ? 'danger' : 'default'}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold">Fluxo de tesouraria</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Desembolsos contratados e reembolsos confirmados, mês a mês
            </p>
          </div>
          <MonthlyFlowChart data={data.mensal} />
        </section>
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3">
            <h2 className="font-display text-base font-semibold">Carteira por estado</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Capital contratado por situação</p>
          </div>
          <PortfolioDonut data={data.estados} />
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <ScaleIcon className="size-4 text-primary" />
            Envelhecimento de atrasos
          </h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">
            Valor em dívida (parcela + multa) por antiguidade do atraso
          </p>
          <BarList items={agingBars} formatValue={formatKzCompact} accent="chart-3" emptyText="Sem atrasos em aberto. Excelente." />
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 text-xs text-muted-foreground sm:grid-cols-4">
            {extra.aging.map((a) => (
              <div key={a.label}>
                <p className="font-mono text-[10px] tracking-wide uppercase">{a.label}</p>
                <p className="mt-0.5 font-display text-sm font-semibold text-foreground tabular-nums">{a.count}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <PiggyBankIcon className="size-4 text-primary" />
            Principais credores
          </h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Credores por capital contribuído</p>
          {extra.credores.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Sem credores registados.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                    <th className="pb-2 font-medium">Credor</th>
                    <th className="pb-2 text-right font-medium">Contratos</th>
                    <th className="pb-2 text-right font-medium">Contribuído</th>
                    <th className="pb-2 text-right font-medium">A receber</th>
                  </tr>
                </thead>
                <tbody>
                  {extra.credores.map((c, i) => (
                    <tr key={i} className="border-b border-border/60 last:border-b-0">
                      <td className="py-2.5 pr-3 font-medium">{fullName(c)}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{c.contratos}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{formatKzCompact(c.contribuido)}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums text-chart-2">{formatKzCompact(c.a_receber)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Concentração por província</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Capital contratado por província do devedor</p>
          <BarList items={extra.provincias} formatValue={formatKzCompact} accent="chart-2" emptyText="Sem contratos." />
        </section>
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Finalidades do crédito</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Montante solicitado por finalidade</p>
          <BarList items={data.finalidades} formatValue={formatKzCompact} emptyText="Sem pedidos." />
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <LandmarkIcon className="size-4 text-primary" />
            Ofertas de bancos parceiros
          </h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Ofertas apresentadas e taxa média mensal</p>
          {extra.bancos.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Ainda não existem ofertas bancárias.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                    <th className="pb-2 pr-3 font-medium">Banco</th>
                    <th className="pb-2 pr-3 text-right font-medium whitespace-nowrap">Ofertas</th>
                    <th className="pb-2 pr-3 text-right font-medium whitespace-nowrap">Aceites</th>
                    <th className="pb-2 pr-3 text-right font-medium">Taxa</th>
                    <th className="pb-2 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {extra.bancos.map((b, i) => (
                    <tr key={i} className="border-b border-border/60 last:border-b-0">
                      <td className="py-2.5 pr-3">
                        <span className="font-medium whitespace-nowrap">{b.sigla ?? b.nome}</span>
                        <span className="block max-w-[160px] truncate text-[11px] text-muted-foreground">{b.nome}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{b.ofertas}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{b.aceites}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">{formatPercent(b.taxa_media, 2)}</td>
                      <td className="py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums">{formatKzCompact(b.valor_ofertado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Maiores exposições em aberto</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Devedores com maior capital em dívida</p>
          {extra.devedores.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Sem exposição ativa.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/70">
              {extra.devedores.map((d, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{fullName(d)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {d.contratos} {d.contratos === 1 ? 'contrato' : 'contratos'} em curso
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums">{formatKz(d.em_aberto)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 border-t border-border pt-4 text-xs text-muted-foreground">
            Exposição total da carteira:{' '}
            <span className="font-mono font-medium text-foreground">{formatKz(exposicaoTotal)}</span>
          </p>
        </section>
      </div>
    </>
  )
}
