/*
 * Theme choice: Ivory (the brand's light theme), White (pure white
 * surfaces, same brand colours), Dark, Night (warm brown-black with cream
 * text; a dark theme, so <html> gets both `dark` and `theme-night`), or
 * System (Ivory or Dark, following the device). Saved on the device in
 * localStorage.
 *
 * The inline script below runs in <head> before first paint, so the page
 * never flashes the wrong theme. Client components use the helpers.
 */

export const THEME_STORAGE_KEY = "theme";
export const THEMES = ["ivory", "white", "dark", "night", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** Browser bar colour for each resolved theme (matches --background). */
const THEME_COLORS = { ivory: "#f6f1e7", white: "#ffffff", dark: "#12241e", night: "#18130e" };

/**
 * Sets the classes on <html> for a choice: `dark`, `theme-white`, `theme-night`, the
 * colour scheme, `data-theme` and the browser bar colour. Self-contained,
 * because the inline script embeds its source.
 */
function applyChoice(choice: string, colors: Record<string, string>): void {
  const d = document.documentElement;
  // Older builds saved "light"; it was the Ivory theme.
  let s = choice === "light" ? "ivory" : choice;
  if (s !== "ivory" && s !== "white" && s !== "dark" && s !== "night") s = "system";
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = s === "system" ? (dark ? "dark" : "ivory") : s;
  const isDark = resolved === "dark" || resolved === "night";
  d.classList.toggle("dark", isDark);
  d.classList.toggle("theme-white", resolved === "white");
  d.classList.toggle("theme-night", resolved === "night");
  d.style.colorScheme = isDark ? "dark" : "light";
  d.setAttribute("data-theme", s);
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute("content", colors[resolved]));
}

/**
 * Inline script for <head>: applies the saved theme (or System) before
 * first paint, and follows device changes while System is chosen.
 */
export const themeScript = `(function(){try{var a=${applyChoice.toString()},c=${JSON.stringify(THEME_COLORS)};function r(){var s=null;try{s=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}a(s||"system",c)}r();window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){if(document.documentElement.getAttribute("data-theme")==="system")a("system",c)})}catch(e){}})()`;

/** The current choice, as last applied to <html>. */
export function readTheme(): Theme {
  const t = document.documentElement.getAttribute("data-theme");
  return (THEMES as readonly string[]).includes(t ?? "") ? (t as Theme) : "system";
}

/** Applies and saves a choice. */
export function setTheme(theme: Theme): void {
  applyChoice(theme, THEME_COLORS);
  try {
    if (theme === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
}

/** For useSyncExternalStore: calls back when <html>'s theme changes. */
export function subscribeTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
