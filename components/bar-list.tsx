import { cn } from '@/lib/utils'

export function BarList({
  items,
  formatValue,
  emptyText = 'Sem dados para mostrar.',
  accent = 'primary',
}: {
  items: { name: string; value: number; count?: number }[]
  formatValue: (value: number) => string
  emptyText?: string
  accent?: 'primary' | 'chart-2' | 'chart-3'
}) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
  }
  const max = Math.max(...items.map((i) => i.value), 1)
  const barColor =
    accent === 'chart-2' ? 'bg-chart-2' : accent === 'chart-3' ? 'bg-chart-3' : 'bg-primary'
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((item, idx) => (
        <li key={`${item.name}-${idx}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate font-medium">{item.name}</span>
              {typeof item.count === 'number' && (
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {item.count} {item.count === 1 ? 'registo' : 'registos'}
                </span>
              )}
            </span>
            <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
              {formatValue(item.value)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full', barColor, idx === 0 ? 'opacity-100' : 'opacity-70')}
              style={{ width: `${Math.max(4, (item.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
