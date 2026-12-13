import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { USERNAME_COOKIE } from "@/lib/auth/username-gate";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Signs out a suspended user (getCurrentUser() sends them here), then
 * shows the calm /suspended page. The account is also banned in Supabase
 * Auth, so it cannot log in again until an admin unsuspends it.
 */
export async function GET(request: NextRequest) {
  if (getSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  (await cookies()).delete(USERNAME_COOKIE);
  return NextResponse.redirect(new URL("/suspended", request.nextUrl.origin));
}
