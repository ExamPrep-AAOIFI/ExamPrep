/**
 * Interface languages. English is the only one for now; to add one, see
 * "Translations" in CLAUDE.md. Lesson content stays English. Safe for the
 * browser.
 */

export const LOCALES = ["en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** How each language is offered in Profile → Settings → Language. */
export const LOCALE_INFO: Record<Locale, { name: string; nativeName: string; dir: "ltr" | "rtl" }> = {
  en: { name: "English", nativeName: "English", dir: "ltr" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}
