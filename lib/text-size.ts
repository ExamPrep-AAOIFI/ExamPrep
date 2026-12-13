/*
 * Text size: Small, Default, Large, Extra large. Saved on the device and
 * applied as `data-text-size` on <html> before first paint. app/globals.css
 * scales the root font size for each value; every Tailwind size is in rem,
 * so all text (lesson text included) follows.
 */

export const TEXT_SIZE_STORAGE_KEY = "studyhub:text-size";
export const TEXT_SIZES = ["sm", "md", "lg", "xl"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const TEXT_SIZE_LABELS: Record<TextSize, string> = {
  sm: "Small",
  md: "Default",
  lg: "Large",
  xl: "Extra large",
};

/** Inline script for <head>: applies the saved size before first paint. */
export const textSizeScript = `(function(){try{var s=localStorage.getItem(${JSON.stringify(TEXT_SIZE_STORAGE_KEY)});if(${JSON.stringify(TEXT_SIZES)}.indexOf(s)>-1&&s!=="md")document.documentElement.setAttribute("data-text-size",s)}catch(e){}})()`;

export function readTextSize(): TextSize {
  const s = document.documentElement.getAttribute("data-text-size");
  return (TEXT_SIZES as readonly string[]).includes(s ?? "") ? (s as TextSize) : "md";
}

export function setTextSize(size: TextSize): void {
  const d = document.documentElement;
  if (size === "md") d.removeAttribute("data-text-size");
  else d.setAttribute("data-text-size", size);
  try {
    if (size === "md") localStorage.removeItem(TEXT_SIZE_STORAGE_KEY);
    else localStorage.setItem(TEXT_SIZE_STORAGE_KEY, size);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
}

/** For useSyncExternalStore: calls back when the size changes. */
export function subscribeTextSize(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-text-size"],
  });
  return () => observer.disconnect();
}
