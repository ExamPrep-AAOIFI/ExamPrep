import "server-only";

import { cookies } from "next/headers";

import { MODE_COOKIE, type AppMode } from "./mode";

/** Sets the mode cookie from a Server Function (readable by the browser, like the menu needs). */
export async function setModeCookie(mode: AppMode): Promise<void> {
  const jar = await cookies();
  if (mode === "cpss") {
    jar.set(MODE_COOKIE, "cpss", {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: false,
    });
  } else {
    jar.delete(MODE_COOKIE);
  }
}
