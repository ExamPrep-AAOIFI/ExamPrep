import { connection } from "next/server";

/**
 * GET /api/version: the build this server is running. The client compares
 * it with the build it was loaded from (components/update-notice.tsx).
 */
export async function GET() {
  // Answer at request time, never from a prerendered or cached copy.
  await connection();
  return Response.json(
    { buildId: process.env.NEXT_PUBLIC_BUILD_ID ?? null },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
