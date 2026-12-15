import type { Question } from "@/lib/learning/questions";

let n = 0;
/** A question for draw tests; only the fields the draws read matter. */
export function q(over: Partial<Question> = {}): Question {
  n += 1;
  const type = over.type ?? "mcq";
  return {
    id: over.id ?? `q${n}`,
    type,
    difficulty: "medium",
    clause: "SS 1, clause 1",
    section: "s1",
    prompt: `Question ${n}?`,
    explanation: "Because.",
    options:
      type === "true_false"
        ? []
        : [0, 1, 2, 3].map((i) => ({ text: `Option ${i}`, correct: i === 0, why: "why" })),
    shuffleOptions: true,
    ...(type === "true_false" ? { answer: true } : {}),
    ...over,
  } as Question;
}
