import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles the link in the "Confirm your email" message.
 *
 * Supports both link styles Supabase can send:
 * - ?code=...                    (the default template, PKCE flow)
 * - ?token_hash=...&type=signup  (a custom template; works across devices)
 *
 * On success the user is signed in and sent to their profile. On failure they
 * go to /login with a friendly notice.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // Where to go after signing in (only our own pages), e.g. /reset-password.
  const nextParam = searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/profile";
  const isReset = next === "/reset-password" || type === "recovery";

  const loginWith = (error: string) =>
    NextResponse.redirect(new URL(isReset ? `/forgot-password?error=${error}` : `/login?error=${error}`, request.url));

  // Supabase adds these when the link has expired or was already used.
  if (searchParams.get("error") || searchParams.get("error_code")) {
    return loginWith("link_expired");
  }

  if (!getSupabaseEnv()) {
    return loginWith("confirm_failed");
  }

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (!error) {
      return NextResponse.redirect(new URL(type === "recovery" ? "/reset-password" : next, request.url));
    }
    return loginWith("link_expired");
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
    // Usually the link was opened in a different browser or app from the one
    // used to sign up. Supabase has still confirmed the email, so logging in
    // works; a reset link has to be opened where it was asked for.
    return loginWith(isReset ? "reset_other_device" : "confirmed_elsewhere");
  }

  return loginWith("confirm_failed");
}
