import "server-only";

import { createHash } from "node:crypto";

import { readAppStatus, writeAppStatus } from "@/lib/app-status";

import { TOKEN_CHECK_HOURS, TOKEN_WARNING_DAYS } from "./settings";

/*
 * When GITHUB_CONTENT_TOKEN expires. GitHub sends the date in the
 * `github-authentication-token-expiration` header of every response to a
 * request made with the token (none for tokens that never expire). We save
 * it in app_status ("github_token") whenever it changes, and check again
 * from the admin home when the saved value is older than TOKEN_CHECK_HOURS
 * or belongs to another token (it was replaced in Vercel).
 */

export type TokenRecord = {
  /** ISO date, or null when the token never expires. */
  expiresAt: string | null;
  /** GitHub refused the token (401): expired, revoked or mistyped. */
  rejected: boolean;
  /** First characters of the token's SHA-256, never the token itself. */
  fingerprint: string;
  checkedAt: string;
};

export type TokenWarning =
  | { kind: "expiring"; expiresAt: string; days: number }
  | { kind: "expired"; expiresAt: string | null };

export function tokenFingerprint(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 12);
}

/**
 * "2027-01-31 10:00:00 UTC" or "2027-01-31 10:00:00 +0800" → ISO, or null.
 */
export function parseGithubExpiry(header: string | null): string | null {
  if (!header) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*(UTC|Z|[+-]\d{2}:?\d{2})?$/.exec(header.trim());
  if (!m) return null;
  const zone = !m[3] || m[3] === "UTC" || m[3] === "Z" ? "Z" : m[3].replace(/^([+-]\d{2})(\d{2})$/, "$1:$2");
  const date = new Date(`${m[1]}T${m[2]}${zone}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// What this server instance last saved, so busy editor sessions don't
// write on every GitHub call.
let lastSaved: { key: string; at: number } | null = null;

/** Called by the GitHub client after every response made with the token. */
export async function noteTokenResponse(res: Response, token: string): Promise<void> {
  const fingerprint = tokenFingerprint(token);
  const rejected = res.status === 401;
  const expiresAt = parseGithubExpiry(res.headers.get("github-authentication-token-expiration"));
  const key = `${fingerprint}|${expiresAt}|${rejected}`;
  if (lastSaved?.key === key && Date.now() - lastSaved.at < TOKEN_CHECK_HOURS * 3_600_000) return;
  lastSaved = { key, at: Date.now() };
  const record: TokenRecord = { expiresAt, rejected, fingerprint, checkedAt: new Date().toISOString() };
  await writeAppStatus("github_token", record);
}

/** Works out the warning (if any) from a saved record. */
export function warningFor(record: TokenRecord, now = new Date()): TokenWarning | null {
  if (record.rejected) return { kind: "expired", expiresAt: record.expiresAt };
  if (!record.expiresAt) return null;
  const ms = new Date(record.expiresAt).getTime() - now.getTime();
  if (ms <= 0) return { kind: "expired", expiresAt: record.expiresAt };
  const days = Math.ceil(ms / 86_400_000);
  return days <= TOKEN_WARNING_DAYS ? { kind: "expiring", expiresAt: record.expiresAt, days } : null;
}

/**
 * The warning for the admin home. Re-checks with one small GitHub call
 * (`refresh`) when the saved record is missing, stale or for another token.
 */
export async function getTokenWarning(refresh: () => Promise<void>): Promise<TokenWarning | null> {
  // The GitHub App's keys never expire, so there is nothing to warn about.
  if (process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY) return null;
  const token = process.env.GITHUB_CONTENT_TOKEN;
  if (!token) return null;
  const fingerprint = tokenFingerprint(token);
  let saved = await readAppStatus<TokenRecord>("github_token");
  const stale =
    !saved ||
    saved.value.fingerprint !== fingerprint ||
    Date.now() - new Date(saved.value.checkedAt).getTime() > TOKEN_CHECK_HOURS * 3_600_000;
  if (stale) {
    lastSaved = null;
    await refresh();
    saved = await readAppStatus<TokenRecord>("github_token");
  }
  if (!saved || saved.value.fingerprint !== fingerprint) return null;
  return warningFor(saved.value);
}
