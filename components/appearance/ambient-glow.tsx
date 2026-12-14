"use client";

import { usePathname } from "next/navigation";

/** Home and the main tab pages: the only places with the ambient glow. */
const GLOW_PATHS = new Set(["/", "/learn", "/practice", "/challenge", "/profile"]);

/**
 * The soft glow behind Home and the main tab pages (`ambient-glow` in
 * app/globals.css: its colour and strength are theme and accent tokens).
 * Never on lesson, quiz or exam pages, so reading stays plain. It is
 * decorative and never moves.
 */
export function AmbientGlow() {
  const pathname = usePathname();
  if (!GLOW_PATHS.has(pathname.replace(/\/$/, "") || "/")) return null;
  return <div aria-hidden data-ambient-glow className="ambient-glow" />;
}
