/** Review item keys ("kind:standard:id"), safe for server and browser code. */
export type ReviewKind = "question" | "term";

export const reviewKeyFor = (kind: ReviewKind, standard: string, id: string) => `${kind}:${standard}:${id}`;

export function parseReviewKey(key: string): { kind: ReviewKind; standard: string; id: string } | null {
  const m = /^(question|term):([a-z0-9]{1,20}):(.{1,120})$/.exec(key);
  return m ? { kind: m[1] as ReviewKind, standard: m[2], id: m[3] } : null;
}
