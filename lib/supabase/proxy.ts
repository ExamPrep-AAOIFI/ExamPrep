import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {
  CHOOSE_USERNAME_PATH,
  ONBOARDING_EXEMPT_PATHS,
  ONBOARDING_PATH,
  USERNAME_COOKIE,
  USERNAME_EXEMPT_PATHS,
  WELCOME_PATH,
  WELCOMED_COOKIE,
} from "@/lib/auth/username-gate";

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
    // Secure on https (always on Vercel); left off for http://localhost.
    cookieOptions: { secure: request.nextUrl.protocol === "https:" || process.env.VERCEL === "1" },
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

  // First visit, signed out: the welcome and guide come before Home.
  if (!signedIn && pathname === "/" && request.method === "GET" && !request.cookies.get(WELCOMED_COOKIE)) {
    return redirectWithCookies(request, WELCOME_PATH, supabaseResponse);
  }

  // Signed-out visitors cannot open protected pages.
  if (!signedIn && PROTECTED_PATHS.some((path) => matches(pathname, path))) {
    return redirectWithCookies(request, "/login", supabaseResponse);
  }

  // Signed-in users have no need for the login and sign-up pages.
  if (signedIn && GUEST_ONLY_PATHS.some((path) => matches(pathname, path))) {
    return redirectWithCookies(request, "/profile", supabaseResponse);
  }

  // Signed-in users without a username choose one before using the app.
  // A cookie holding their id skips the lookup once a username is known.
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  if (
    userId &&
    request.method === "GET" &&
    !USERNAME_EXEMPT_PATHS.some((path) => matches(pathname, path)) &&
    request.cookies.get(USERNAME_COOKIE)?.value !== userId
  ) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("username, onboarded_at")
      .eq("id", userId)
      .maybeSingle();
    // On an error (for example, the profile migration has not been run)
    // there is no gate, rather than a locked-out app.
    if (!error && profile && !profile.username) {
      const target = `${CHOOSE_USERNAME_PATH}?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
      return redirectWithCookies(request, target, supabaseResponse);
    }
    // Then the welcome steps (exam date, daily goal, study time, hold to begin).
    if (
      !error &&
      profile?.username &&
      !profile.onboarded_at &&
      !ONBOARDING_EXEMPT_PATHS.some((path) => matches(pathname, path))
    ) {
      return redirectWithCookies(request, ONBOARDING_PATH, supabaseResponse);
    }
    if (!error && profile?.username && profile.onboarded_at) {
      supabaseResponse.cookies.set(USERNAME_COOKIE, userId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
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
  "/onboarding",
  "/notifications",
  "/progress",
  "/plan",
  "/recap",
  "/admin",
  /^\/standards\/[^/]+\/lessons\/[^/]+\/quiz(?:\/|$)/,
  /^\/standards\/[^/]+\/test(?:\/|$)/,
  // Practice sessions (the Practice tab itself shows a sign-in prompt).
  /^\/practice\/.+/,
  // Challenges (the Challenge tab itself shows a sign-in prompt).
  /^\/challenge\/.+/,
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
  const url = new URL(to, request.nextUrl.origin);
  const response = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  from.headers.forEach((value, key) => {
    if (key.toLowerCase() === "cache-control") response.headers.set(key, value);
  });
  return response;
}
