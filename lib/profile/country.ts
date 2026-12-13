/** Countries: ISO 3166-1 alpha-2 codes, shown as flags. Safe for the browser. */

/** The flag emoji for a two-letter code ("MY" → 🇲🇾), or "" if it isn't one. */
export function flagEmoji(code: string | null | undefined): string {
  if (!code || !/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
