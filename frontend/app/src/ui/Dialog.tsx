import type { ReactNode } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import type { IconSvgElement } from '@hugeicons/react'
import {
  Dialog as ShadcnDialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

export type DialogTone = 'default' | 'primary' | 'in' | 'out' | 'move' | 'warning' | 'destructive'

/** How wide the modal gets on sm+ screens. Phones always use the full width. */
export type DialogSize = 'md' | 'lg' | 'xl'

const sizeClass: Record<DialogSize, string> = {
  md: 'sm:max-w-md',
  lg: 'sm:max-w-xl',
  xl: 'sm:max-w-3xl',
}

const toneBand: Record<DialogTone, string> = {
  default: 'bg-muted/50',
  primary: 'bg-primary/8',
  in: 'bg-flow-in/8',
  out: 'bg-flow-out/8',
  move: 'bg-flow-move/8',
  warning: 'bg-warning/10',
  destructive: 'bg-destructive/8',
}

const toneMark: Record<DialogTone, string> = {
  default: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/15 text-primary',
  in: 'bg-flow-in/15 text-flow-in',
  out: 'bg-flow-out/15 text-flow-out',
  move: 'bg-flow-move/15 text-flow-move',
  warning: 'bg-warning/20 text-warning',
  destructive: 'bg-destructive/15 text-destructive',
}

interface DialogProps {
  open: boolean
  title: string
  onOpenChange: (open: boolean) => void
  children: ReactNode
  /** One line under the title saying what this dialog does. */
  description?: string
  /** Shown in a tinted mark beside the title. */
  icon?: IconSvgElement
  /** Tints the header band — match it to what the dialog acts on. */
  tone?: DialogTone
  /** Actions pinned to the bottom; the body scrolls independently. */
  footer?: ReactNode
  /** Widen for dense forms — the default is comfortable for a few fields. */
  size?: DialogSize
  className?: string
}

/**
 * The app's modal shell. A tinted header band carries the icon, title and a
 * one-line explanation; the body scrolls on its own so long forms never push
 * their actions off screen; the footer stays put.
 *
 * On phones it docks to the bottom edge as a sheet, which is where thumbs are.
 */
export function Dialog({
  open,
  title,
  onOpenChange,
  children,
  description,
  icon,
  tone = 'default',
  footer,
  size = 'md',
  className,
}: DialogProps) {
  return (
    <ShadcnDialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'flex flex-col gap-0 overflow-hidden p-0',
          // Mobile: bottom sheet; sm+: centered modal
          'bottom-0 top-auto start-0 end-0 w-full max-w-none translate-x-0 translate-y-0 rtl:translate-x-0 rounded-t-xl rounded-b-none',
          'sm:bottom-auto sm:top-1/2 sm:start-1/2 sm:end-auto sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rtl:translate-x-1/2 sm:rounded-xl',
          // A bottom sheet rises from the edge it is docked to; the centred
          // modal keeps the small settle-in zoom from the base dialog.
          'max-sm:data-open:zoom-in-100 max-sm:data-open:slide-in-from-bottom max-sm:data-open:duration-300',
          'max-sm:data-closed:zoom-out-100 max-sm:data-closed:slide-out-to-bottom max-sm:data-closed:duration-200',
          sizeClass[size],
          'max-h-[92dvh] sm:max-h-[85dvh]',
          className,
        )}
      >
        <DialogHeader
          className={cn(
            'shrink-0 flex-row items-start gap-3 border-b px-5 py-4 pe-14',
            toneBand[tone],
          )}
        >
          {icon && (
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-md',
                toneMark[tone],
              )}
              aria-hidden
            >
              <HugeiconsIcon icon={icon} strokeWidth={2} />
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <DialogTitle className="font-heading text-base font-semibold tracking-tight">
              {title}
            </DialogTitle>
            {description && (
              <DialogDescription className="text-xs leading-relaxed">
                {description}
              </DialogDescription>
            )}
          </div>
        </DialogHeader>

        {/* As a mobile bottom sheet this sits flush against the screen edge, so
            whichever band is last has to clear the home indicator. Both get the
            inset; it resolves to 0 in a browser tab and on desktop. */}
        <div
          className={cn(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5',
            !footer && 'pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5',
          )}
        >
          {children}
        </div>

        {footer && (
          <DialogFooter className="mx-0 mb-0 shrink-0 gap-2 rounded-none border-t bg-muted/40 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 max-sm:[&>[data-slot=button]]:w-full">
            {footer}
          </DialogFooter>
        )}
      </DialogContent>
    </ShadcnDialog>
  )
}
