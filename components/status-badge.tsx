import { cn } from '@/lib/utils'
import { statusMeta, type Tone } from '@/lib/status'

const TONE_CLASS: Record<Tone, string> = {
  ok: 'border-chart-2/35 bg-chart-2/12 text-chart-2',
  warn: 'border-primary/40 bg-primary/12 text-primary',
  bad: 'border-destructive/35 bg-destructive/10 text-destructive',
  neutral: 'border-border bg-muted text-foreground/80',
  muted: 'border-border bg-transparent text-muted-foreground',
}

export function StatusBadge({
  status,
  label,
  tone,
  className,
  dot = true,
}: {
  status?: string | null
  label?: string
  tone?: Tone
  className?: string
  dot?: boolean
}) {
  const meta = statusMeta(status)
  const finalTone = tone ?? meta.tone
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        TONE_CLASS[finalTone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {label ?? meta.label}
    </span>
  )
}
