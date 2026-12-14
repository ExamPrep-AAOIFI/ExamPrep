import { cn } from "@/lib/utils";

import { AccentPicker } from "./accent-picker";
import { TextSizePicker } from "./text-size-picker";
import { ThemePicker } from "./theme-picker";

/**
 * Text size, theme and accent, saved on this device (each saves itself). Shown in Profile → Appearance
 * and in the lesson "Aa" menu.
 */
export function AppearanceSettings({
  idPrefix = "appearance",
  className,
}: {
  idPrefix?: string;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-6", className)}>
      <TextSizePicker id={`${idPrefix}-text-size`} />
      <ThemePicker id={`${idPrefix}-theme`} />
      <AccentPicker id={`${idPrefix}-accent`} />
    </div>
  );
}
