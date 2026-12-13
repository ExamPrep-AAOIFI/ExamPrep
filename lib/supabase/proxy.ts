import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "./env";

/**
 * Refreshes the Supabase login session on every request and writes the
 * updated auth cookies to both the request (for Server Components) and the
 * response (for the browser). Also sends signed-out visitors away from
 * protected pages. Called from the root proxy.ts.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const env = getSupabaseEnv();
  if (!env) {
    // Not configured yet: let the request through untouched.
    return supabaseResponse;
  }

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        // Stop CDNs from caching responses that carry auth cookies.
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value),
        );
      },
    },
  });

  // Do not run code between createServerClient and getClaims(): it can make
  // users get logged out at random. getClaims() validates the token and
  // refreshes it when it has expired.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  // Signed-out visitors cannot open protected pages.
  if (!signedIn && PROTECTED_PATHS.some((path) => matches(pathname, path))) {
    return redirectWithCookies(request, "/login", supabaseResponse);
  }

  // Signed-in users have no need for the login and sign-up pages.
  if (signedIn && GUEST_ONLY_PATHS.some((path) => matches(pathname, path))) {
    return redirectWithCookies(request, "/profile", supabaseResponse);
  }

  // Always return supabaseResponse as is, so the refreshed cookies reach the
  // browser.
  return supabaseResponse;
}

/**
 * Pages that need a signed-in user: a path (sub-paths included) or a
 * pattern. Lesson quizzes and their results are protected.
 */
const PROTECTED_PATHS: (string | RegExp)[] = [
  "/profile",
  /^\/standards\/[^/]+\/lessons\/[^/]+\/quiz(?:\/|$)/,
];

/** Pages only for signed-out visitors. */
const GUEST_ONLY_PATHS = ["/login", "/signup"];

function matches(pathname: string, path: string | RegExp) {
  if (path instanceof RegExp) return path.test(pathname);
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Redirects while keeping any auth cookies set during this request. */
function redirectWithCookies(
  request: NextRequest,
  to: string,
  from: NextResponse,
) {
  const url = request.nextUrl.clone();
  url.pathname = to;
  url.search = "";
  const response = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  from.headers.forEach((value, key) => {
    if (key.toLowerCase() === "cache-control") response.headers.set(key, value);
  });
  return response;
}
