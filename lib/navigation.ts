import { t } from "@/lib/i18n";

/** Keys for the main navigation; the client maps each to its icon. */
export type NavKey = "home" | "learn" | "practice" | "challenge" | "profile";
export type NavItem = { key: NavKey; href: string; label: string };

/**
 * The app's main destinations, shown in the bottom bar on phones and
 * tablets and in the header on laptops. Lessons, key points and terms live
 * inside Learn (each standard's page links to them).
 */
const MAIN_NAV: NavItem[] = [
  { key: "home", href: "/", label: t("nav.home") },
  { key: "learn", href: "/learn", label: t("nav.learn") },
  { key: "practice", href: "/practice", label: t("nav.practice") },
  { key: "challenge", href: "/challenge", label: t("nav.challenge") },
  { key: "profile", href: "/profile", label: t("nav.profile") },
];

export function getMainNav(): NavItem[] {
  return MAIN_NAV;
}
