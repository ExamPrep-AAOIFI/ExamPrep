/*
 * The Hijri date for display (Home's eyebrow), from the browser's
 * Umm al-Qura calendar, moved by the student's Hijri adjustment (−2…+2
 * days, Profile → Appearance). Month names are our own transliterations so
 * they read the same in every browser.
 */

export const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Ula",
  "Jumada al-Akhirah",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhul Qa'dah",
  "Dhul Hijjah",
] as const;

export type HijriDate = { day: number; month: number; monthName: string; year: number };

/** The Hijri date of `now` (shifted by `offset` days), or null if the browser has no Hijri calendar. */
export function hijriDate(now: Date, offset = 0): HijriDate | null {
  try {
    const d = new Date(now.getTime());
    d.setDate(d.getDate() + offset);
    let day = 0;
    let month = 0;
    let year = 0;
    new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", year: "numeric" })
      .formatToParts(d)
      .forEach((p) => {
        const n = parseInt(p.value, 10);
        if (p.type === "day") day = n;
        if (p.type === "month") month = n;
        if (p.type === "year") year = n;
      });
    if (!day || month < 1 || month > 12 || !year) return null;
    return { day, month, monthName: HIJRI_MONTHS[month - 1], year };
  } catch {
    return null;
  }
}
