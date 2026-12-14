/*
 * Accent of the day (Profile → Appearance → Accent). The base theme
 * (Ivory, White, Dark, Night) never changes; an accent changes only the
 * main accent colour and the glow (app/globals.css, html[data-accent]).
 * Content-box colours (valid, invalid, warning…) never change.
 *
 * Choices, saved on the device in localStorage (`studyhub:accent`):
 *   brand  StudyHub's own emerald and gold (the default)
 *   daily  a different accent each weekday, in the device's time zone
 *   one of the seven daily accents, always
 * With Daily, "Special days" (`studyhub:special-days`) also gives a Ramadan
 * accent through the month and an Eid accent on 1 Shawwal and
 * 10 Dhul Hijjah, from the Umm al-Qura calendar (Intl, no package), moved
 * by the Hijri adjustment (`studyhub:hijri-offset`, −2…+2 days), since
 * local calendars differ.
 *
 * The inline script below runs in <head> before first paint, so there is no
 * flash, and again when the tab comes back (the day may have changed).
 */

export const ACCENT_STORAGE_KEY = "studyhub:accent";
export const SPECIAL_DAYS_KEY = "studyhub:special-days";
export const HIJRI_OFFSET_KEY = "studyhub:hijri-offset";
/** Fired on window when any of the three settings change. */
export const ACCENT_EVENT = "studyhub:accent";

/** The daily accents, Monday first (the order shown in Appearance). */
export const DAILY_ACCENTS = ["dawn", "sea", "olive", "sky", "jumuah", "date-palm", "mint"] as const;
export type DailyAccent = (typeof DAILY_ACCENTS)[number];
/** Accents that only "Special days" uses. */
export type SpecialAccent = "ramadan" | "eid";
export type AccentName = DailyAccent | SpecialAccent;
export type AccentChoice = "brand" | "daily" | DailyAccent;
export const ACCENT_CHOICES: readonly AccentChoice[] = ["brand", "daily", ...DAILY_ACCENTS];

export const ACCENT_INFO: Record<"brand" | AccentName, { label: string; day?: string }> = {
  brand: { label: "StudyHub" },
  dawn: { label: "Dawn", day: "Monday" },
  sea: { label: "Sea", day: "Tuesday" },
  olive: { label: "Olive", day: "Wednesday" },
  sky: { label: "Sky", day: "Thursday" },
  jumuah: { label: "Jumu'ah", day: "Friday" },
  "date-palm": { label: "Date palm", day: "Saturday" },
  mint: { label: "Mint", day: "Sunday" },
  ramadan: { label: "Ramadan" },
  eid: { label: "Eid" },
};

export const HIJRI_OFFSETS = [-2, -1, 0, 1, 2] as const;

/**
 * The accent to show now for these settings, or "" for StudyHub's own.
 * Self-contained, because the inline script embeds its source.
 */
function pickAccent(choice: string, special: boolean, offset: number, now: Date): string {
  // Sunday first, as Date.getDay() counts.
  const week = ["mint", "dawn", "sea", "olive", "sky", "jumuah", "date-palm"];
  if (choice !== "daily") return week.indexOf(choice) > -1 ? choice : "";
  if (special) {
    try {
      const d = new Date(now.getTime());
      d.setDate(d.getDate() + offset);
      let month = 0;
      let day = 0;
      new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric" })
        .formatToParts(d)
        .forEach((p) => {
          if (p.type === "month") month = parseInt(p.value, 10);
          if (p.type === "day") day = parseInt(p.value, 10);
        });
      if (month === 9) return "ramadan";
      if ((month === 10 && day === 1) || (month === 12 && day === 10)) return "eid";
    } catch {
      // No Hijri calendar in this browser: the weekday accent is fine.
    }
  }
  return week[now.getDay()];
}

/** Reads the saved settings and sets data-accent on <html>. Self-contained. */
function applyAccent(pick: typeof pickAccent): void {
  let choice = "brand";
  let special = false;
  let offset = 0;
  try {
    choice = localStorage.getItem("studyhub:accent") || "brand";
    special = localStorage.getItem("studyhub:special-days") === "1";
    offset = parseInt(localStorage.getItem("studyhub:hijri-offset") || "0", 10) || 0;
  } catch {
    // Private mode: StudyHub's own accent.
  }
  if (offset < -2 || offset > 2) offset = 0;
  const d = document.documentElement;
  const accent = pick(choice, special, offset, new Date());
  if (accent) d.setAttribute("data-accent", accent);
  else d.removeAttribute("data-accent");
  d.setAttribute("data-accent-choice", choice);
}

/** Inline script for <head>: applies the accent before first paint and when the tab returns. */
export const accentScript = `(function(){try{var p=${pickAccent.toString()},a=${applyAccent.toString()};a(p);document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")a(p)})}catch(e){}})()`;

/* ── Browser helpers ───────────────────────────────────────────────── */

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  applyAccent(pickAccent);
  window.dispatchEvent(new Event(ACCENT_EVENT));
}

export type AccentSettings = { choice: AccentChoice; special: boolean; offset: number };

let cached: AccentSettings | null = null;
let cachedKey = "";

/** The saved settings (a stable object, for useSyncExternalStore). */
export function readAccentSettings(): AccentSettings {
  const raw = read(ACCENT_STORAGE_KEY);
  const choice = (ACCENT_CHOICES as readonly string[]).includes(raw ?? "") ? (raw as AccentChoice) : "brand";
  const special = read(SPECIAL_DAYS_KEY) === "1";
  const n = parseInt(read(HIJRI_OFFSET_KEY) ?? "0", 10);
  const offset = n >= -2 && n <= 2 ? n : 0;
  const key = `${choice}|${special}|${offset}`;
  if (!cached || key !== cachedKey) {
    cached = { choice, special, offset };
    cachedKey = key;
  }
  return cached;
}

export function setAccentChoice(choice: AccentChoice): void {
  write(ACCENT_STORAGE_KEY, choice === "brand" ? null : choice);
}
export function setSpecialDays(on: boolean): void {
  write(SPECIAL_DAYS_KEY, on ? "1" : null);
}
export function setHijriOffset(offset: number): void {
  write(HIJRI_OFFSET_KEY, offset === 0 ? null : String(offset));
}

/** The accent showing now ("brand" when none), from <html>. */
export function currentAccent(): "brand" | AccentName {
  const a = document.documentElement.getAttribute("data-accent");
  return a && a in ACCENT_INFO ? (a as AccentName) : "brand";
}

/** For useSyncExternalStore: calls back when the accent settings change. */
export function subscribeAccent(onChange: () => void): () => void {
  window.addEventListener(ACCENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-accent"] });
  return () => {
    window.removeEventListener(ACCENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    observer.disconnect();
  };
}
