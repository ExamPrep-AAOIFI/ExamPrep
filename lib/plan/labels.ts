import type { PlanStatus } from "./build";

/** Calm status labels and one-line explanations (safe for server and browser code). */
export const PLAN_STATUS: Record<PlanStatus, { label: string; tone: "valid" | "info" | "gold" | "muted"; text: string }> = {
  ahead: { label: "Ahead", tone: "valid", text: "You have more time than the lessons need. A good place to be." },
  on_track: { label: "On track", tone: "valid", text: "Your daily goal fits the lessons left before revision starts." },
  slightly_behind: {
    label: "Slightly behind",
    tone: "gold",
    text: "A few more minutes a day would bring you back on track.",
  },
  behind: { label: "Behind", tone: "gold", text: "The lessons left need more time than your daily goal gives." },
  done: { label: "Lessons done", tone: "valid", text: "Every published lesson and test is passed. Revise and take the mocks." },
};

export const PHASE_TEXT: Record<"learn" | "revise" | "mock" | "final", string> = {
  learn: "Lessons in pathway order, each with its quiz, then the standard test.",
  revise: "My mistakes, weak areas, mixed practice, key points and terms.",
  mock: "The mock papers, spaced out, with the last one a few days before the exam.",
  final: "Light review only. Rest well before the exam.",
};

/** "Mon 3 Feb" in English, for a YYYY-MM-DD day. */
export function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
