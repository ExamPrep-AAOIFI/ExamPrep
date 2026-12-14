"use client";

import { Monitor, Moon, MoonStar, Sun, SunMedium, type LucideIcon } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useSyncExternalStore } from "react";

import {
  readTheme,
  setTheme,
  subscribeTheme,
  THEMES,
  type Theme,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS: Record<Theme, { label: string; icon: LucideIcon; swatch: string }> = {
  ivory: { label: "Ivory", icon: SunMedium, swatch: "bg-swatch-ivory text-swatch-ink" },
  white: { label: "White", icon: Sun, swatch: "bg-swatch-white text-swatch-ink" },
  dark: { label: "Dark", icon: Moon, swatch: "bg-swatch-dark text-swatch-ivory" },
  night: { label: "Night", icon: MoonStar, swatch: "bg-swatch-night text-swatch-cream" },
  system: {
    label: "System",
    icon: Monitor,
    swatch:
      "bg-[linear-gradient(135deg,var(--color-swatch-ivory)_50%,var(--color-swatch-dark)_50%)] text-transparent",
  },
};

/** Ivory / White / Dark / Night / System. Saved on this device. */
export function ThemePicker({ id = "theme" }: { id?: string }) {
  // The server has no theme; "" shows nothing selected until hydrated.
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "");

  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-semibold text-heading">
        Theme
      </p>
      <RadioGroup.Root
        aria-labelledby={`${id}-label`}
        value={theme}
        onValueChange={(v) => setTheme(v as Theme)}
        className="mt-2.5 grid grid-cols-2 gap-2"
      >
        {THEMES.map((value) => {
          const { label, icon: Icon, swatch } = OPTIONS[value];
          return (
            <RadioGroup.Item
              key={value}
              value={value}
              className="flex min-h-12 items-center last:col-span-2 gap-2.5 rounded-lg border border-border bg-card px-3 text-left text-sm font-medium transition-colors hover:border-primary/40 hover:bg-secondary/50 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:text-secondary-foreground data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border border-swatch-ink/20",
                  swatch,
                )}
              >
                <Icon className="size-3.5" />
              </span>
              {label}
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
    </div>
  );
}
