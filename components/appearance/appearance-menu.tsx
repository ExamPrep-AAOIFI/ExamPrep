"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { AppearanceSettings } from "./appearance-settings";

/** The "Aa" button in the lesson top bar: text size, theme, accent and `extra` (the reading mode switch). */
export function AppearanceMenu({ extra }: { extra?: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="Text size and theme"
        title="Text size and theme"
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-2 font-serif text-base font-semibold transition-colors hover:bg-secondary hover:text-secondary-foreground data-[state=open]:bg-secondary data-[state=open]:text-secondary-foreground"
      >
        <span aria-hidden>Aa</span>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[min(36rem,calc(100dvh-6rem))] w-[22rem] overflow-y-auto"
      >
        {extra ? <div className="mb-4 border-b border-border/70 pb-3">{extra}</div> : null}
        <AppearanceSettings idPrefix="lesson" />
      </PopoverContent>
    </Popover>
  );
}
