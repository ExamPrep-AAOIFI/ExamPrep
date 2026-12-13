import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/*
 * Vercel Cron calls our cron routes with "Authorization: Bearer
 * <CRON_SECRET>" (server-only env var; never NEXT_PUBLIC_). Without the
 * variable, every call is refused.
 */
export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  // Compare hashes so the lengths always match and the time is constant.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}
