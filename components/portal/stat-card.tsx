import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'primary' | 'bad'
}) {
  return (
    <div
      className={cn(
        'rounded-xl border bg-card p-4',
        tone === 'primary' ? 'border-primary/35' : tone === 'bad' ? 'border-destructive/35' : 'border-border',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">{label}</p>
        {icon && (
          <span
            className={cn(
              'flex size-7 items-center justify-center rounded-lg border',
              tone === 'primary'
                ? 'border-primary/30 bg-primary/10 text-primary'
                : tone === 'bad'
                  ? 'border-destructive/30 bg-destructive/10 text-destructive'
                  : 'border-border bg-muted text-muted-foreground',
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          'mt-2 font-display text-2xl font-semibold tabular-nums',
          tone === 'bad' ? 'text-destructive' : 'text-foreground',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}
