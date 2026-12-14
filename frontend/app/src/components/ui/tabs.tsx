"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

/*
 * Two looks, one behaviour.
 *
 * `default` is a segmented control: a sunken track (`--tabs-list-bg` plus the
 * field inset shade) with the chosen segment raised out of it as a small card.
 * Use it for switching views of the same data.
 *
 * `line` is a row of labels over a hairline, the chosen one underlined in the
 * product colour. Use it where the tabs head a large region of their own and a
 * filled track would compete with the content under it.
 *
 * The segment's fill, shadow and text colour all transition together over the
 * same 180ms, so a change of tab reads as one move rather than three flickers.
 */
const tabsListVariants = cva(
  [
    "group/tabs-list relative items-center text-muted-foreground group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col",
    // A horizontal strip that runs out of room scrolls instead of crushing its
    // triggers into each other, the failure mode on narrow phones.
    "max-w-full group-data-horizontal/tabs:overflow-x-auto group-data-horizontal/tabs:overscroll-x-contain",
    "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
  ],
  {
    variants: {
      variant: {
        default:
          "gap-0.5 rounded-lg bg-(--tabs-list-bg) p-[3px] shadow-field group-data-horizontal/tabs:h-9 pointer-coarse:group-data-horizontal/tabs:h-11",
        line: "gap-4 rounded-none border-b border-border bg-transparent group-data-horizontal/tabs:h-10",
      },
      fullWidth: {
        true: "flex w-full justify-stretch",
        false: "inline-flex w-fit",
      },
    },
    defaultVariants: {
      variant: "default",
      fullWidth: false,
    },
  }
)

function TabsList({
  className,
  variant = "default",
  fullWidth = false,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      data-fullwidth={fullWidth ? "true" : "false"}
      className={cn(tabsListVariants({ variant, fullWidth }), className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-full flex-1 items-center justify-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap text-(--tabs-inactive-foreground) outline-none",
        "transition-[background-color,box-shadow,color] duration-180 ease-out",
        "hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        "disabled:pointer-events-none disabled:opacity-50",
        "group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start",
        "has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // Only stretch-to-fill lists divide the space between triggers. Everywhere
        // else a trigger keeps its natural width so the list scrolls (see TabsList)
        // rather than shrinking labels until they collide.
        "group-data-[fullwidth=false]/tabs-list:flex-none group-data-[fullwidth=false]/tabs-list:shrink-0",
        // Segmented: the active segment is a raised card in the track.
        "group-data-[variant=default]/tabs-list:rounded-md",
        "group-data-[variant=default]/tabs-list:data-active:bg-(--tabs-active-bg) group-data-[variant=default]/tabs-list:data-active:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-control",
        // Line: an underline that fades and grows in from the centre.
        "group-data-[variant=line]/tabs-list:px-0.5 group-data-[variant=line]/tabs-list:data-active:text-foreground",
        "after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-center after:scale-x-50 after:rounded-full after:bg-primary after:opacity-0 after:transition-[opacity,scale] after:duration-180 after:ease-out",
        "group-data-[variant=line]/tabs-list:data-active:after:scale-x-100 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "flex-1 text-sm outline-none data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-200",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
