import { cn } from '@/lib/utils'
import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from 'lucide-react'

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delta,
  tone = 'default',
  className,
}: {
  label: string
  value: string
  hint?: string
  icon?: React.ComponentType<{ className?: string }>
  delta?: { value: string; direction: 'up' | 'down' | 'flat'; good?: boolean }
  tone?: 'default' | 'primary' | 'danger'
  className?: string
}) {
  const DeltaIcon =
    delta?.direction === 'up' ? ArrowUpRightIcon : delta?.direction === 'down' ? ArrowDownRightIcon : MinusIcon
  const deltaGood = delta?.good ?? delta?.direction === 'up'

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-border bg-card p-4',
        tone === 'primary' && 'border-primary/25',
        tone === 'danger' && 'border-destructive/25',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        {Icon && (
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg border',
              tone === 'primary' && 'border-primary/25 bg-primary/10 text-primary',
              tone === 'danger' && 'border-destructive/25 bg-destructive/10 text-destructive',
              tone === 'default' && 'border-border bg-muted text-muted-foreground',
            )}
          >
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <p
        className={cn(
          'mt-3 font-display text-[26px] leading-none font-semibold tracking-tight tabular-nums',
          tone === 'danger' ? 'text-destructive' : 'text-foreground',
        )}
      >
        {value}
      </p>
      {(hint || delta) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {delta && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums',
                deltaGood ? 'bg-chart-2/12 text-chart-2' : 'bg-destructive/10 text-destructive',
              )}
            >
              <DeltaIcon className="size-3" />
              {delta.value}
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      )}
    </div>
  )
}
