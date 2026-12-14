import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The app's base surface: an opaque card lifted by `--shadow-card`.
 *
 * `padded` is the common case (a block of content). Leave it off for a panel
 * whose children run edge to edge, such as a `PanelHeader` over a row list.
 */
export function Panel({
  as: Comp = 'div',
  padded = false,
  className,
  children,
  ...rest
}: {
  as?: 'div' | 'section' | 'article' | 'aside'
  padded?: boolean
  className?: string
  children: ReactNode
  'aria-label'?: string
  'aria-labelledby'?: string
}) {
  return (
    <Comp
      data-slot="panel"
      className={cn('glass-panel rounded-xl border', padded && 'p-4 sm:p-5', className)}
      {...rest}
    >
      {children}
    </Comp>
  )
}

/**
 * The band across the top of a grouped list: an eyebrow title, an optional
 * count, an optional trailing action. `tone="urgent"` turns the title red for
 * groups that need attention (overdue, over budget).
 */
export function PanelHeader({
  title,
  count,
  action,
  tone = 'default',
  className,
}: {
  title: ReactNode
  count?: number
  action?: ReactNode
  tone?: 'default' | 'urgent'
  className?: string
}) {
  return (
    <div
      className={cn(
        'glass-inset-header flex min-h-10 items-center gap-2.5 border-b px-4 py-2',
        className,
      )}
    >
      <h2 className={cn('eyebrow', tone === 'urgent' && 'text-destructive')}>{title}</h2>
      {count != null && (
        <span className="rounded-sm bg-muted px-1.5 text-xs font-medium tabular-nums text-muted-foreground">
          {count}
        </span>
      )}
      {action && <div className="ms-auto flex items-center gap-1">{action}</div>}
    </div>
  )
}

/** Rows inside a panel, separated by hairlines. */
export function PanelList({ className, children }: { className?: string; children: ReactNode }) {
  return <ul className={cn('divide-y divide-border/70', className)}>{children}</ul>
}
