import { t } from "@/lib/i18n";
import { countryName, flagEmoji } from "@/lib/profile/country";
import { cn } from "@/lib/utils";

/**
 * A student's country as a flag emoji, named for screen readers and on
 * hover ("Country: Malaysia"). Renders nothing without a valid code.
 */
export function CountryFlag({ code, className }: { code: string | null | undefined; className?: string }) {
  const flag = flagEmoji(code);
  if (!code || !flag) return null;
  const label = t("country.flagLabel", { name: countryName(code) });
  return (
    <span role="img" aria-label={label} title={label} className={cn("inline-block leading-none", className)}>
      {flag}
    </span>
  );
}
