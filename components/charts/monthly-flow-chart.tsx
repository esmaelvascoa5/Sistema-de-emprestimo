'use client'

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { formatKz, formatKzCompact } from '@/lib/format'
import type { MonthlyPoint } from '@/lib/queries/dashboard'

const config = {
  desembolsado: { label: 'Desembolsado', color: 'var(--chart-1)' },
  recebido: { label: 'Recebido', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function MonthlyFlowChart({ data }: { data: MonthlyPoint[] }) {
  return (
    <ChartContainer config={config} className="h-[260px] w-full">
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="fillDesembolsado" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-desembolsado)" stopOpacity={0.32} />
            <stop offset="95%" stopColor="var(--color-desembolsado)" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="fillRecebido" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-recebido)" stopOpacity={0.28} />
            <stop offset="95%" stopColor="var(--color-recebido)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} minTickGap={16} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={74}
          tickFormatter={(v: number) => formatKzCompact(v)}
          tickCount={4}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              indicator="line"
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as keyof typeof config]?.label ?? name}</span>
                  <span className="font-mono font-medium tabular-nums">{formatKz(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="desembolsado"
          type="monotone"
          stroke="var(--color-desembolsado)"
          strokeWidth={2}
          fill="url(#fillDesembolsado)"
          activeDot={{ r: 4 }}
        />
        <Area
          dataKey="recebido"
          type="monotone"
          stroke="var(--color-recebido)"
          strokeWidth={2}
          fill="url(#fillRecebido)"
          activeDot={{ r: 4 }}
        />
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  )
}
