import { t } from "@/lib/i18n";
import type { AppMode } from "@/lib/mode";

/** Keys for the main navigation; the client maps each to its icon. */
export type NavKey = "home" | "learn" | "flashcards" | "practice" | "challenge" | "profile";
export type NavItem = { key: NavKey; href: string; label: string };

/*
 * The app's main destinations, shown in the bottom bar on phones and
 * tablets and in the header on laptops. Each mode has its own menu:
 *   normal — Home · Learn · Flashcards · Profile (read freely)
 *   cpss   — Today · Pathway · Practice · Challenge · Profile
 */
const NAV: Record<AppMode, NavItem[]> = {
  normal: [
    { key: "home", href: "/", label: t("nav.home") },
    { key: "learn", href: "/learn", label: t("nav.learn") },
    { key: "flashcards", href: "/practice/flashcards?mode=browse", label: t("nav.flashcards") },
    { key: "profile", href: "/profile", label: t("nav.profile") },
  ],
  cpss: [
    { key: "home", href: "/", label: t("nav.today") },
    { key: "learn", href: "/learn", label: t("nav.pathway") },
    { key: "practice", href: "/practice", label: t("nav.practice") },
    { key: "challenge", href: "/challenge", label: t("nav.challenge") },
    { key: "profile", href: "/profile", label: t("nav.profile") },
  ],
};

export function getMainNav(): Record<AppMode, NavItem[]> {
  return NAV;
}
