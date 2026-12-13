export const THEME_STORAGE_KEY = "theme";

/**
 * Inline script for <head>: picks the saved theme, or the system setting if
 * the user never chose, and sets the "dark" class before first paint. Also
 * follows system changes while no choice is saved.
 */
export const themeScript = `(function(){try{var k="${THEME_STORAGE_KEY}",d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: dark)");function a(){var s=localStorage.getItem(k);var dark=s?s==="dark":m.matches;d.classList.toggle("dark",dark);d.style.colorScheme=dark?"dark":"light"}a();m.addEventListener("change",a)}catch(e){}})()`;
