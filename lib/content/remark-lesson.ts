import type {
  Blockquote,
  Emphasis,
  Heading,
  Paragraph,
  Parent,
  Root,
  RootContent,
  Text,
} from "mdast";

import { headingIds, headingShift } from "./markdown";

export const CALLOUT_TYPES = [
  "plain",
  "example",
  "valid",
  "invalid",
  "basis",
  "mistake",
  "link",
] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

const TAG = /^\[!([a-z]+)\][ \t]*/;

function isCalloutType(value: string): value is CalloutType {
  return (CALLOUT_TYPES as readonly string[]).includes(value);
}

/**
 * Turns `> [!type] Optional title` blockquotes into <aside data-callout>
 * elements, and gives headings ids and a shifted level, so the page title is
 * the only <h1>. Unknown types stay ordinary blockquotes. Arabic words get
 * lang="ar", dir="rtl" and the Arabic font.
 */
export function remarkLesson() {
  return (tree: Root) => {
    const headings: Heading[] = [];
    const shift = headingShift(tree);

    for (const node of tree.children) {
      if (node.type === "heading") headings.push(node);
      if (node.type === "blockquote") transformCallout(node);
    }

    wrapArabic(tree);

    const ids = headingIds(headings);
    headings.forEach((h, i) => {
      h.depth = Math.min(6, h.depth + shift) as Heading["depth"];
      h.data = { ...h.data, hProperties: { id: ids[i] } };
    });
  };
}

function transformCallout(node: Blockquote) {
  const first = node.children[0];
  if (first?.type !== "paragraph") return;
  const text = first.children[0];
  if (text?.type !== "text") return;

  const match = TAG.exec(text.value);
  if (!match || !isCalloutType(match[1])) return;
  const type = match[1];

  // The rest of the first line is the title, e.g. "Ṣarf (صرف)".
  let rest = text.value.slice(match[0].length);
  let title = "";
  const newline = rest.indexOf("\n");
  if (newline === -1) {
    // No line break in this text node: the whole remainder is the title
    // only if nothing follows it in the paragraph.
    if (first.children.length === 1) {
      title = rest.trim();
      rest = "";
    }
  } else {
    title = rest.slice(0, newline).trim();
    rest = rest.slice(newline + 1);
  }

  (text as Text).value = rest;
  if (!rest) first.children.shift();
  if (first.children.length === 0) node.children.shift();
  else trimLeadingBreak(first);

  node.data = {
    ...node.data,
    hName: "aside",
    hProperties: { dataCallout: type, dataTitle: title || undefined },
  };
}

function trimLeadingBreak(p: Paragraph) {
  const head = p.children[0];
  if (head?.type === "break") p.children.shift();
}

const ARABIC_RUN =
  /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF](?:[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s]*[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF])?/g;

function arabicSpan(value: string): Emphasis {
  return {
    type: "emphasis",
    children: [{ type: "text", value }],
    data: {
      hName: "span",
      hProperties: { lang: "ar", dir: "rtl", className: ["arabic-inline"] },
    },
  };
}

function wrapArabic(node: Parent) {
  const next: RootContent[] = [];
  for (const child of node.children as RootContent[]) {
    if (child.type === "text" && ARABIC_RUN.test(child.value)) {
      ARABIC_RUN.lastIndex = 0;
      let last = 0;
      for (const m of child.value.matchAll(ARABIC_RUN)) {
        const start = m.index ?? 0;
        if (start > last) next.push({ type: "text", value: child.value.slice(last, start) });
        next.push(arabicSpan(m[0]));
        last = start + m[0].length;
      }
      if (last < child.value.length) next.push({ type: "text", value: child.value.slice(last) });
    } else {
      if ("children" in child) wrapArabic(child as Parent);
      next.push(child);
    }
  }
  ARABIC_RUN.lastIndex = 0;
  (node as { children: RootContent[] }).children = next;
}
