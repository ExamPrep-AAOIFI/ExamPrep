/**
 * Turns an untrusted "where to go next" value (a `?next=` parameter, a form
 * field, a notification link) into a path on this site, or `fallback`.
 *
 * A plain `startsWith("/") && !startsWith("//")` check is not enough:
 * browsers and `new URL()` read a backslash as a slash and drop tabs and
 * new lines, so `/\evil.com` and `/\t/evil.com` both lead to evil.com.
 * Here the value is resolved against a dummy origin and kept only if it
 * stays on that origin.
 */
export function safeNextPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2000) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  // Backslashes and control characters (tab, CR, LF…) are never in our paths.
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  const base = "https://studyhub.invalid";
  try {
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
