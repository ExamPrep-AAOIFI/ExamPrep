import { DEFAULT_LOCALE, type Locale } from "./config";
import { en } from "./messages/en";

/*
 * A small i18n helper. Interface text lives in lib/i18n/messages/<locale>.ts;
 * components call t("profile.rows.badges") or t("profile.badgesDetail",
 * { earned: 2, total: 9 }), and tn() for counts. Safe for server and
 * browser code. Only English exists, so the locale is always the default;
 * when a second language is added, pass the user's locale (see
 * CLAUDE.md → Translations).
 */

/** A message: plain text, or one form per plural category. */
type Plural = { readonly one: string; readonly other: string; readonly zero?: string; readonly two?: string; readonly few?: string; readonly many?: string };

/** The shape every language file must have (the English keys, any wording). */
export type Messages = DeepStrings<typeof en>;
type DeepStrings<T> = { readonly [K in keyof T]: T[K] extends string ? string : T[K] extends Plural ? Plural : DeepStrings<T[K]> };

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends Plural ? never : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
type PluralLeaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? never : T[K] extends Plural ? `${P}${K}` : PluralLeaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Keys of plain messages, e.g. "nav.home". */
export type MessageKey = Leaves<typeof en>;
/** Keys of count messages, e.g. "profile.friendsCount". */
export type PluralKey = PluralLeaves<typeof en>;

const CATALOGUES: Record<Locale, Messages> = { en };

export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return CATALOGUES[locale] ?? CATALOGUES[DEFAULT_LOCALE];
}

function lookup(locale: Locale, key: string): unknown {
  const find = (m: Messages) => key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], m);
  return find(getMessages(locale)) ?? find(CATALOGUES[DEFAULT_LOCALE]);
}

/** Fills {name} placeholders. */
export function format(template: string, values?: Record<string, string | number>): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

/** A plain message, with {placeholders} filled. */
export function t(key: MessageKey, values?: Record<string, string | number>, locale: Locale = DEFAULT_LOCALE): string {
  const message = lookup(locale, key);
  return typeof message === "string" ? format(message, values) : key;
}

/** A count message: picks the plural form for `count` ({count} is filled too). */
export function tn(key: PluralKey, count: number, values?: Record<string, string | number>, locale: Locale = DEFAULT_LOCALE): string {
  const forms = lookup(locale, key) as Plural | undefined;
  if (!forms || typeof forms !== "object") return key;
  const category = new Intl.PluralRules(locale).select(count) as keyof Plural;
  return format(forms[category] ?? forms.other, { count, ...values });
}

/** The <html lang> and dir for a locale. */
export { DEFAULT_LOCALE, LOCALE_INFO, LOCALES, isLocale, type Locale } from "./config";
