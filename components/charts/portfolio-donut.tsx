'use client'

import { Cell, Pie, PieChart } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatKz, formatKzCompact } from '@/lib/format'
import { statusMeta } from '@/lib/status'
import type { DistributionDatum } from '@/lib/queries/dashboard'

const COLORS: Record<string, string> = {
  ATIVO: 'var(--chart-2)',
  EM_ATRASO: 'var(--chart-3)',
  CONCLUIDO: 'var(--chart-5)',
  CANCELADO: 'var(--chart-4)',
  INCOBRAVEL: 'var(--chart-1)',
}

export function PortfolioDonut({ data }: { data: DistributionDatum[] }) {
  const total = data.reduce((acc, d) => acc + d.total, 0)
  const config: ChartConfig = Object.fromEntries(
    data.map((d) => [d.status, { label: statusMeta(d.status).label }]),
  )
  const chartData = data.map((d) => ({
    ...d,
    label: statusMeta(d.status).label,
    fill: COLORS[d.status] ?? 'var(--chart-4)',
  }))

  if (total === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Sem contratos registados.</p>
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative mx-auto w-full max-w-[220px]">
        <ChartContainer config={config} className="aspect-square h-[200px] w-full">
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(value, _name, item) => {
                    const datum = item?.payload as { label?: string; count?: number } | undefined
                    return (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {datum?.label} · {datum?.count} {datum?.count === 1 ? 'contrato' : 'contratos'}
                        </span>
                        <span className="font-mono font-medium tabular-nums">{formatKz(Number(value))}</span>
                      </div>
                    )
                  }}
                />
              }
            />
            <Pie data={chartData} dataKey="total" nameKey="status" innerRadius={62} outerRadius={86} strokeWidth={3} stroke="var(--card)" paddingAngle={2}>
              {chartData.map((d) => (
                <Cell key={d.status} fill={d.fill} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Carteira</span>
          <span className="font-display text-xl font-semibold tabular-nums">{formatKzCompact(total)}</span>
        </div>
      </div>
      <ul className="mt-1 flex flex-col divide-y divide-border/70">
        {chartData.map((d) => (
          <li key={d.status} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: d.fill }} />
              <span className="truncate">{d.label}</span>
              <span className="text-xs text-muted-foreground">· {d.count}</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatKzCompact(d.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
