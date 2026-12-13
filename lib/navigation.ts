import "server-only";

import { getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";

/** Keys for the main navigation; the client maps each to its icon. */
export type NavKey = "home" | "lessons" | "terms" | "revise" | "profile";
export type NavItem = { key: NavKey; href: string; label: string };

/**
 * The app's main destinations, shown in the bottom bar on phones and
 * tablets and in the header on laptops. Study links go to the first
 * standard until there is a standard picker.
 */
export function getMainNav(): NavItem[] {
  const first = getStandards()[0]?.slug;
  return [
    { key: "home", href: "/", label: "Home" },
    ...(first
      ? ([
          { key: "lessons", href: routes.standard(first), label: "Lessons" },
          { key: "terms", href: routes.terms(first), label: "Terms" },
          { key: "revise", href: routes.keyPoints(first), label: "Revise" },
        ] satisfies NavItem[])
      : []),
    { key: "profile", href: "/profile", label: "Profile" },
  ];
}
