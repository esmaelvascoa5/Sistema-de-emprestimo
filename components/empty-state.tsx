import { InboxIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export function EmptyState({
  title,
  description,
  className,
  action,
}: {
  title: string
  description?: string
  className?: string
  action?: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
        <InboxIcon className="size-5" />
      </span>
      <p className="mt-4 font-display text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
