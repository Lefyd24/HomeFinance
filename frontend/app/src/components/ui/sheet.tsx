import * as React from 'react'
import { Dialog as SheetPrimitive } from 'radix-ui'
import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon } from '@hugeicons/core-free-icons'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-scrim data-open:animate-in data-open:fade-in-0 data-open:duration-300 data-closed:animate-out data-closed:fade-out-0 data-closed:duration-200',
        className,
      )}
      {...props}
    />
  )
}

type SheetSize = 'sm' | 'md' | 'lg' | 'xl'

/** Panel width from `sm` up, for side sheets. Phones always get the full width. */
const sheetSizeClass: Record<SheetSize, string> = {
  sm: 'data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm',
  md: 'data-[side=left]:sm:max-w-md data-[side=right]:sm:max-w-md',
  lg: 'data-[side=left]:sm:max-w-lg data-[side=right]:sm:max-w-lg',
  xl: 'data-[side=left]:sm:max-w-xl data-[side=right]:sm:max-w-xl data-[side=left]:lg:max-w-2xl data-[side=right]:lg:max-w-2xl',
}

/**
 * A drawer.
 *
 * Side sheets are full-height panels from `sm` up. On a phone a side panel
 * would be a full-screen takeover with nothing to tap to dismiss it, so below
 * `sm` the same sheet rises from the bottom instead, stopping short of the top
 * so a strip of the page stays visible (and tappable) behind the scrim.
 *
 * Layout is a fixed column: `SheetHeader` and `SheetFooter` hold their size and
 * `SheetBody` is the only part that scrolls, so actions never leave the screen.
 *
 * Motion: the panel travels its full width/height on the shared `ease-out`
 * curve. Entering takes 300ms, leaving 200ms.
 */
function SheetContent({
  className,
  children,
  side = 'right',
  size = 'md',
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: 'top' | 'right' | 'bottom' | 'left'
  size?: SheetSize
  showCloseButton?: boolean
}) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          'glass-popover fixed z-50 flex flex-col gap-0 bg-clip-padding p-0 text-sm text-popover-foreground outline-none',
          'ease-out data-open:animate-in data-open:duration-300 data-closed:animate-out data-closed:duration-200',
          // Bottom and top sheets.
          'data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:rounded-t-xl data-[side=bottom]:border-t',
          'data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b',
          'data-[side=bottom]:data-open:slide-in-from-bottom data-[side=bottom]:data-closed:slide-out-to-bottom',
          'data-[side=top]:data-open:slide-in-from-top data-[side=top]:data-closed:slide-out-to-top',
          // Side sheets, phone: a tall bottom sheet.
          'max-sm:data-[side=left]:inset-x-0 max-sm:data-[side=left]:bottom-0 max-sm:data-[side=left]:max-h-[92dvh] max-sm:data-[side=left]:h-[92dvh] max-sm:data-[side=left]:rounded-t-xl max-sm:data-[side=left]:border-t',
          'max-sm:data-[side=right]:inset-x-0 max-sm:data-[side=right]:bottom-0 max-sm:data-[side=right]:max-h-[92dvh] max-sm:data-[side=right]:h-[92dvh] max-sm:data-[side=right]:rounded-t-xl max-sm:data-[side=right]:border-t',
          'max-sm:data-[side=left]:data-open:slide-in-from-bottom max-sm:data-[side=left]:data-closed:slide-out-to-bottom',
          'max-sm:data-[side=right]:data-open:slide-in-from-bottom max-sm:data-[side=right]:data-closed:slide-out-to-bottom',
          // Side sheets, sm and up: a full-height panel on its edge.
          'sm:data-[side=left]:inset-y-0 sm:data-[side=left]:left-0 sm:data-[side=left]:h-full sm:data-[side=left]:w-full sm:data-[side=left]:border-e',
          'sm:data-[side=right]:inset-y-0 sm:data-[side=right]:right-0 sm:data-[side=right]:h-full sm:data-[side=right]:w-full sm:data-[side=right]:border-s',
          'sm:data-[side=left]:data-open:slide-in-from-left sm:data-[side=left]:data-closed:slide-out-to-left',
          'sm:data-[side=right]:data-open:slide-in-from-right sm:data-[side=right]:data-closed:slide-out-to-right',
          sheetSizeClass[size],
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close data-slot="sheet-close" asChild>
            <Button variant="ghost" className="absolute top-3 end-3" size="icon-sm">
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
              <span className="sr-only">Close</span>
            </Button>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      // `pe-14` keeps a long title clear of the close button.
      className={cn('flex shrink-0 flex-col gap-1 border-b px-5 py-4 pe-14', className)}
      {...props}
    />
  )
}

/** The scrolling middle of a sheet. */
function SheetBody({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-body"
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-4',
        className,
      )}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      // A footer sits on the screen's bottom edge on every layout, so it has to
      // clear the home indicator. Resolves to 0 in a browser tab.
      className={cn(
        'mt-auto flex shrink-0 flex-col-reverse gap-2 border-t bg-muted/30 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn('font-heading text-base font-semibold tracking-tight text-foreground', className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
