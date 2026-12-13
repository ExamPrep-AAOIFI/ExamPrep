"use client"

import * as React from "react"
import { Progress as ProgressPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

const tones = {
  primary: "bg-primary",
  gold: "bg-gold",
} as const

/** A slim progress bar. The fill animates in on first render. */
function Progress({
  className,
  value,
  tone = "primary",
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & {
  tone?: keyof typeof tones
}) {
  const pct = Math.max(0, Math.min(100, value ?? 0))
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={pct}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-foreground/[0.07] dark:bg-foreground/[0.1]",
        className
      )}
      {...props}
    >
      <div className="h-full w-full origin-left animate-grow-x">
        <ProgressPrimitive.Indicator
          data-slot="progress-indicator"
          className={cn(
            "h-full w-full rounded-full transition-transform duration-700 ease-out",
            tones[tone]
          )}
          style={{ transform: `translateX(-${100 - pct}%)` }}
        />
      </div>
    </ProgressPrimitive.Root>
  )
}

export { Progress }
