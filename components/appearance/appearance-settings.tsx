import { cn } from "@/lib/utils";

import { TextSizePicker } from "./text-size-picker";
import { ThemePicker } from "./theme-picker";

/**
 * Text size and theme, saved on this device. Shown in Profile → Appearance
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
    </div>
  );
}
