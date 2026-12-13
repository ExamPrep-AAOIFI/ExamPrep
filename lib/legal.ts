/** Legal text, contact details and the app version, in one place. */

export const DISCLAIMER =
  "StudyHub is independent study material made by students, for students. It is not affiliated with, endorsed by, or approved by AAOIFI. All lessons are written in our own words with references to the AAOIFI Shari'ah Standards. If anything in our explanations conflicts with the official AAOIFI Shari'ah Standards, the official AAOIFI text prevails.";

/** One line, for the sign-up page and the footer. */
export const DISCLAIMER_SHORT =
  "StudyHub is independent and not affiliated with or endorsed by AAOIFI.";

export const CONTACT_EMAIL = "shahzodomonboev717@gmail.com";

/** The app version students see, from package.json ("1.0.0"). */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

/**
 * This build's id (Vercel deployment id, commit, or build time). Used by
 * the "new version" notice and shown in full only in the admin area.
 */
export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "development";

/** When this build was made (ISO), for "Version 1.0.0 · 13 Dec 2026". */
export const BUILD_DATE = process.env.NEXT_PUBLIC_BUILD_DATE ?? "";

/** "Version 1.0.0 · 13 Dec 2026" (no build date in development). */
export function versionLine(): string {
  const date = BUILD_DATE
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
        new Date(BUILD_DATE),
      )
    : "";
  return date ? `Version ${APP_VERSION} · ${date}` : `Version ${APP_VERSION}`;
}
