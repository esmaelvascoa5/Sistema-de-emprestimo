'use client'

import { Area, AreaChart, XAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatKz } from '@/lib/format'
import type { MonthlyPoint } from '@/lib/queries/dashboard'

const config = {
  desembolsado: { label: 'Desembolsado', color: 'var(--primary)' },
  recebido: { label: 'Recebido', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function HeroSparkline({ data }: { data: MonthlyPoint[] }) {
  return (
    <ChartContainer config={config} className="h-[168px] w-full [&_.recharts-cartesian-axis-tick_text]:fill-ink-muted">
      <AreaChart data={data} margin={{ left: 0, right: 0, top: 6, bottom: 0 }}>
        <defs>
          <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-desembolsado)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--color-desembolsado)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" tick={{ fontSize: 10 }} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="line"
              className="border-ink-line bg-ink text-ink-foreground"
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-ink-muted">{config[name as keyof typeof config]?.label ?? name}</span>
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
          fill="url(#heroFill)"
          activeDot={{ r: 4 }}
        />
        <Area
          dataKey="recebido"
          type="monotone"
          stroke="var(--color-recebido)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          fill="transparent"
          activeDot={{ r: 3 }}
        />
      </AreaChart>
    </ChartContainer>
  )
}
