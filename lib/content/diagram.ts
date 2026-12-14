import { parse as parseYaml } from "yaml";

/*
 * Diagrams inside lessons: a ```diagram YAML block, drawn by <Diagram> in
 * the app's own style (theme colours, any width). Kinds:
 *   flow    — steps in order (left to right on wide screens, top to bottom on phones)
 *   compare — two or three columns side by side (e.g. allowed / not allowed)
 */

export type DiagramData =
  | { kind: "flow"; title: string; caption: string; steps: { label: string; note: string }[] }
  | {
      kind: "compare";
      title: string;
      caption: string;
      columns: { title: string; tone: "valid" | "invalid" | "info" | "gold"; items: string[] }[];
    };

const TONES = ["valid", "invalid", "info", "gold"] as const;

export function parseDiagram(source: string): DiagramData | null {
  let raw: unknown;
  try {
    raw = parseYaml(source);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const title = text(r.title);
  const caption = text(r.caption);
  if (r.type === "compare") {
    const columns = Array.isArray(r.columns)
      ? r.columns
          .filter((c): c is Record<string, unknown> => !!c && typeof c === "object")
          .map((c) => ({
            title: text(c.title),
            tone: ((TONES as readonly string[]).includes(text(c.tone)) ? text(c.tone) : "info") as (typeof TONES)[number],
            items: Array.isArray(c.items) ? c.items.map(text).filter(Boolean) : [],
          }))
          .filter((c) => c.title && c.items.length)
      : [];
    if (columns.length < 2 || columns.length > 3) return null;
    return { kind: "compare", title, caption, columns };
  }
  const steps = Array.isArray(r.steps)
    ? r.steps
        .map((s) => (typeof s === "string" ? { label: s.trim(), note: "" } : s && typeof s === "object" ? { label: text((s as Record<string, unknown>).label), note: text((s as Record<string, unknown>).note) } : null))
        .filter((s): s is { label: string; note: string } => !!s && !!s.label)
    : [];
  if (steps.length < 2 || steps.length > 7) return null;
  return { kind: "flow", title, caption, steps };
}
