"use client";

import { CalendarDays } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useSyncExternalStore } from "react";

import { Switch } from "@/components/ui/switch";
import {
  ACCENT_CHOICES,
  ACCENT_INFO,
  currentAccent,
  HIJRI_OFFSETS,
  readAccentSettings,
  setAccentChoice,
  setHijriOffset,
  setSpecialDays,
  subscribeAccent,
  type AccentChoice,
} from "@/lib/accent";
import { cn } from "@/lib/utils";

/** Fixed swatch colours (app/globals.css, --color-swatch-*). */
const SWATCH: Record<AccentChoice, string> = {
  brand:
    "bg-[linear-gradient(135deg,var(--color-swatch-brand)_55%,var(--color-swatch-gold)_55%)]",
  daily:
    "bg-[conic-gradient(var(--color-swatch-dawn)_0_14%,var(--color-swatch-sea)_0_28%,var(--color-swatch-olive)_0_42%,var(--color-swatch-sky)_0_57%,var(--color-swatch-jumuah)_0_71%,var(--color-swatch-date-palm)_0_85%,var(--color-swatch-mint)_0)]",
  dawn: "bg-swatch-dawn",
  sea: "bg-swatch-sea",
  olive: "bg-swatch-olive",
  sky: "bg-swatch-sky",
  jumuah: "bg-swatch-jumuah",
  "date-palm": "bg-swatch-date-palm",
  mint: "bg-swatch-mint",
};

/** Before hydration nothing is selected (the server can't read localStorage). */
const SERVER = { choice: "", special: false, offset: 0 } as const;

/**
 * Accent: StudyHub (default), Daily (a different accent each weekday) or
 * one accent always; with Daily, special days (Ramadan, Eid); and the
 * Hijri adjustment. Saved on this device; each change applies at once.
 */
export function AccentPicker({ id = "accent" }: { id?: string }) {
  const settings: { choice: AccentChoice | ""; special: boolean; offset: number } =
    useSyncExternalStore<{ choice: AccentChoice | ""; special: boolean; offset: number }>(
      subscribeAccent,
      readAccentSettings,
      () => SERVER,
    );
  const today = useSyncExternalStore(subscribeAccent, currentAccent, () => null);

  return (
    <div className="grid gap-5">
      <div>
        <p id={`${id}-label`} className="text-sm font-semibold text-heading">
          Accent
        </p>
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-muted-foreground">
          Changes the main colour and the glow. Your theme and the callout colours stay the same.
        </p>
        <RadioGroup.Root
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint`}
          value={settings.choice}
          onValueChange={(v) => setAccentChoice(v as AccentChoice)}
          className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3"
        >
          {ACCENT_CHOICES.map((value) => {
            const label = value === "daily" ? "Daily" : ACCENT_INFO[value].label;
            const detail =
              value === "brand"
                ? "Emerald and gold"
                : value === "daily"
                  ? today && settings.choice === "daily" && today !== "brand"
                    ? `Today: ${ACCENT_INFO[today].label}`
                    : "Changes each day"
                  : ACCENT_INFO[value].day;
            return (
              <RadioGroup.Item
                key={value}
                value={value}
                className={cn(
                  "flex min-h-14 items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-secondary/50 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:text-secondary-foreground data-[state=checked]:ring-1 data-[state=checked]:ring-primary",
                  value === "daily" && "sm:col-span-2",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border border-swatch-ink/20",
                    SWATCH[value],
                  )}
                >
                  {value === "daily" ? <CalendarDays className="size-3.5 text-white" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-muted-foreground">{detail}</span>
                </span>
              </RadioGroup.Item>
            );
          })}
        </RadioGroup.Root>
      </div>

      {settings.choice === "daily" ? (
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <label htmlFor={`${id}-special`} className="text-sm font-semibold text-heading">
              Special days
            </label>
            <p id={`${id}-special-hint`} className="mt-0.5 text-sm text-muted-foreground">
              A Ramadan accent through the month, and an Eid accent on 1 Shawwal and 10 Dhul
              Hijjah.
            </p>
          </div>
          <Switch
            id={`${id}-special`}
            aria-describedby={`${id}-special-hint`}
            checked={settings.special}
            onCheckedChange={setSpecialDays}
            className="mt-1"
          />
        </div>
      ) : null}

      <div>
        <p id={`${id}-hijri-label`} className="text-sm font-semibold text-heading">
          Hijri date
        </p>
        <p id={`${id}-hijri-hint`} className="mt-0.5 text-sm text-muted-foreground">
          Move it by a day or two to match your local calendar.
        </p>
        <RadioGroup.Root
          aria-labelledby={`${id}-hijri-label`}
          aria-describedby={`${id}-hijri-hint`}
          value={settings.choice === "" ? "" : String(settings.offset)}
          onValueChange={(v) => setHijriOffset(Number(v))}
          orientation="horizontal"
          className="mt-2.5 grid grid-cols-5 gap-1 rounded-xl border border-border bg-muted p-1"
        >
          {HIJRI_OFFSETS.map((n) => (
            <RadioGroup.Item
              key={n}
              value={String(n)}
              aria-label={n === 0 ? "No change" : `${n > 0 ? "Plus" : "Minus"} ${Math.abs(n)} day${Math.abs(n) === 1 ? "" : "s"}`}
              className="min-h-11 rounded-lg text-sm font-medium text-muted-foreground tabular-nums transition-colors hover:bg-card/60 hover:text-foreground data-[state=checked]:bg-card data-[state=checked]:text-primary data-[state=checked]:shadow-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
            >
              {n === 0 ? "0" : n > 0 ? `+${n}` : `−${Math.abs(n)}`}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
    </div>
  );
}
