import Image from 'next/image'
import { cn } from '@/lib/utils'

export function BrandMark({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const dimensions = size === 'sm' ? 'h-9 w-36' : size === 'lg' ? 'h-16 w-64' : 'h-12 w-48'
  return (
    <span className={cn('relative inline-block shrink-0 overflow-hidden rounded-md bg-black', dimensions, className)}>
      <Image
        src="/esm-credix-logo-cropped.png"
        alt="ESM Credix — sistema de gestão de empréstimos"
        fill
        unoptimized
        sizes={size === 'lg' ? '256px' : size === 'sm' ? '144px' : '192px'}
        className="object-contain object-center"
        preload={size === 'lg'}
      />
    </span>
  )
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return <BrandMark size={compact ? 'sm' : 'md'} />
}
