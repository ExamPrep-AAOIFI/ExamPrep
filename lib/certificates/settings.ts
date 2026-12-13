/** Completion certificate: wording and format, in one place. Safe for the browser. */

/** The course named on the certificate. */
export const CERTIFICATE_COURSE = "StudyHub course in AAOIFI Shari'ah Standards";

/** Printed on every certificate and on the verification page. Keep this wording. */
export const CERTIFICATE_STATEMENT = "StudyHub certificate of completion. Not an AAOIFI qualification.";

/** Characters for ids like SH-7F3K-9Q2M (no 0/O or 1/I, so ids are easy to read out). */
export const CERTIFICATE_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CERTIFICATE_ID_PREFIX = "SH";
/** Two groups of four characters. */
export const CERTIFICATE_ID_GROUPS = [4, 4] as const;
export const CERTIFICATE_ID_PATTERN = /^SH-[0-9A-Z]{4}-[0-9A-Z]{4}$/;

/** Longest reason an admin may give when revoking. */
export const REVOKE_REASON_MAX = 300;

/** The certificate's date, e.g. "13 December 2026". */
export function formatCertificateDate(isoDate: string): string {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
