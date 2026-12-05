import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function SplitPage({
  children,
  rail,
  side = 'end',
  className,
}: {
  children: ReactNode
  rail?: ReactNode
  side?: 'start' | 'end'
  className?: string
}) {
  const railNode = rail ? <aside className="min-w-0 space-y-4">{rail}</aside> : null
  return (
    <div
      className={cn(
        'grid items-start gap-4',
        rail &&
          (side === 'start'
            ? 'xl:grid-cols-[260px_minmax(0,1fr)]'
            : 'xl:grid-cols-[minmax(0,1fr)_300px]'),
        className,
      )}
    >
      {side === 'start' ? railNode : null}
      <div className="min-w-0 space-y-4">{children}</div>
      {side === 'end' ? railNode : null}
    </div>
  )
}

export function RailSection({
  title,
  eyebrow,
  actions,
  children,
  className,
}: {
  title: string
  eyebrow?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('border-y bg-transparent', className)}>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
        <div className="min-w-0">
          {eyebrow ? (
            <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
              {eyebrow}
            </div>
          ) : null}
          <h3 className="truncate font-display text-[15px] font-semibold">{title}</h3>
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  )
}

export function DetailRow({
  label,
  value,
  mono,
}: {
  label: string
  value: ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b py-2 last:border-b-0">
      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      <span className={cn('min-w-0 text-right text-[13px]', mono && 'font-mono text-[11px]')}>
        {value}
      </span>
    </div>
  )
}
