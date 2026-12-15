/*
 * Two text sizes, each saved on the device and applied to <html> before
 * first paint:
 *
 * - App text size (`data-text-size`): app/globals.css scales the root font
 *   size; every Tailwind size is in rem, so all text follows. Extra small
 *   and Small are smaller on phones; from tablets up both stay at the
 *   earlier Small size.
 * - Lesson text size (`data-lesson-size`): scales only the lesson reading
 *   text (`--lesson-scale`, used by LessonMarkdown), on phones and tablets.
 *   Laptops keep the default lesson size.
 */

type SizeSetting<S extends string> = {
  storageKey: string;
  attribute: string;
  sizes: readonly S[];
  fallback: S;
};

function makeSetting<S extends string>({ storageKey, attribute, sizes, fallback }: SizeSetting<S>) {
  const script = `(function(){try{var s=localStorage.getItem(${JSON.stringify(storageKey)});if(${JSON.stringify(sizes)}.indexOf(s)>-1&&s!==${JSON.stringify(fallback)})document.documentElement.setAttribute(${JSON.stringify(attribute)},s)}catch(e){}})()`;

  const read = (): S => {
    const s = document.documentElement.getAttribute(attribute);
    return (sizes as readonly string[]).includes(s ?? "") ? (s as S) : fallback;
  };

  const set = (size: S): void => {
    const d = document.documentElement;
    if (size === fallback) d.removeAttribute(attribute);
    else d.setAttribute(attribute, size);
    try {
      if (size === fallback) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, size);
    } catch {
      // Private mode: the choice lasts until the page is closed.
    }
  };

  /** For useSyncExternalStore: calls back when the size changes. */
  const subscribe = (onChange: () => void): (() => void) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: [attribute] });
    return () => observer.disconnect();
  };

  return { script, read, set, subscribe };
}

// ---- App text size ----------------------------------------------------------

export const TEXT_SIZE_STORAGE_KEY = "studyhub:text-size";
export const TEXT_SIZES = ["xs", "sm", "md", "lg", "xl"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const TEXT_SIZE_LABELS: Record<TextSize, string> = {
  xs: "Extra small",
  sm: "Small",
  md: "Default",
  lg: "Large",
  xl: "Extra large",
};

const appSize = makeSetting<TextSize>({
  storageKey: TEXT_SIZE_STORAGE_KEY,
  attribute: "data-text-size",
  sizes: TEXT_SIZES,
  fallback: "md",
});

/** Inline script for <head>: applies the saved size before first paint. */
export const textSizeScript = appSize.script;
export const readTextSize = appSize.read;
export const setTextSize = appSize.set;
export const subscribeTextSize = appSize.subscribe;

// ---- Lesson text size -------------------------------------------------------

export const LESSON_SIZE_STORAGE_KEY = "studyhub:lesson-size";
export const LESSON_SIZES = ["xs", "sm", "md", "lg", "xl"] as const;
export type LessonSize = (typeof LESSON_SIZES)[number];

export const LESSON_SIZE_LABELS: Record<LessonSize, string> = TEXT_SIZE_LABELS;

const lessonSize = makeSetting<LessonSize>({
  storageKey: LESSON_SIZE_STORAGE_KEY,
  attribute: "data-lesson-size",
  sizes: LESSON_SIZES,
  fallback: "md",
});

export const lessonSizeScript = lessonSize.script;
export const readLessonSize = lessonSize.read;
export const setLessonSize = lessonSize.set;
export const subscribeLessonSize = lessonSize.subscribe;
