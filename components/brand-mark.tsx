import { cn } from '@/lib/utils'

export function BrandMark({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'sm' ? 'size-8 text-base' : size === 'lg' ? 'size-12 text-2xl' : 'size-9 text-lg'
  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-xl bg-primary font-display font-bold text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]',
        box,
        className,
      )}
    >
      K
      <span className="absolute right-1 bottom-1 size-1.5 rounded-full bg-primary-foreground/60" />
    </span>
  )
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark />
      {!compact && (
        <div className="leading-none">
          <p className="font-display text-base font-semibold tracking-tight text-sidebar-foreground">Kixikila</p>
          <p className="mt-1 text-[11px] tracking-wide text-muted-foreground uppercase">Central de operações</p>
        </div>
      )}
    </div>
  )
}
