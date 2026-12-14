import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function PageContainer({
  children,
  className,
  wide = false,
}: {
  children: ReactNode
  className?: string
  wide?: boolean
}) {
  return (
    <div
      className={cn(
        // Gutters step up with the screen: a phone keeps 16px so content has room,
        // a tablet gets 24px, a laptop 32px. Never the desktop gutter on a phone.
        'mx-auto w-full px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8',
        wide ? 'max-w-7xl' : 'max-w-6xl',
        className,
      )}
    >
      {children}
    </div>
  )
}
