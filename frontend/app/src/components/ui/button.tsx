import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/*
 * Flat buttons: a shape of colour, no border, no shadow. Hover moves the fill
 * one step, press moves it one more, so state is carried by colour alone.
 * The neutral variants fill with translucent ink (`--fill*`), which reads the
 * same on the canvas, a card or a dialog.
 *
 * Touch: on a coarse pointer every size grows one step, and an invisible
 * `::after` pads the hit box out by 4px on each side, so even the compact
 * sizes clear a 44px target without making toolbar rows look chunky.
 */
const buttonVariants = cva(
  [
    "group/button relative inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap outline-none select-none",
    "transition-[background-color,color,opacity,scale] duration-150 ease-out",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "active:not-aria-[haspopup]:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
    "pointer-coarse:after:absolute pointer-coarse:after:-inset-1",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary),white_10%)] active:bg-[color-mix(in_oklch,var(--primary),black_8%)] dark:hover:bg-[color-mix(in_oklch,var(--primary),white_14%)]",
        outline:
          "bg-fill text-foreground hover:bg-fill-hover active:bg-fill-active aria-expanded:bg-fill-hover",
        secondary:
          "bg-primary/10 text-primary hover:bg-primary/15 active:bg-primary/20 aria-expanded:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/22",
        ghost:
          "text-foreground/85 hover:bg-fill hover:text-foreground active:bg-fill-hover aria-expanded:bg-fill aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/15 active:bg-destructive/20 dark:bg-destructive/18 dark:hover:bg-destructive/25",
        link: "text-primary underline-offset-4 hover:underline",
        success:
          "bg-success text-success-foreground hover:bg-[color-mix(in_oklch,var(--success),black_7%)] active:bg-[color-mix(in_oklch,var(--success),black_12%)] dark:hover:bg-[color-mix(in_oklch,var(--success),white_6%)]",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3.5 pointer-coarse:h-10 has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3",
        xs: "h-7 gap-1 rounded-sm px-2 text-xs pointer-coarse:h-8 has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 text-[0.8125rem] pointer-coarse:h-9 has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-10 gap-2 px-4 pointer-coarse:h-11 has-data-[icon=inline-end]:pe-3.5 has-data-[icon=inline-start]:ps-3.5",
        icon: "size-9 pointer-coarse:size-10",
        "icon-xs":
          "size-7 rounded-sm pointer-coarse:size-8 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8 pointer-coarse:size-9",
        "icon-lg": "size-10 pointer-coarse:size-11",
        "icon-xl": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
