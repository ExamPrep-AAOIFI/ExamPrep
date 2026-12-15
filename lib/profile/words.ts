import "server-only";

import { getExpressions, getStandard, getTerms, WORDS_SLUG } from "@/lib/content/load";
import type { CurrentUser } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

export type BankWord = {
  standard: string;
  id: string;
  kind: "term" | "expression";
  word: string;
  meaning: string;
  example?: string;
  /** "SS 1" for a term, null for an expression. */
  from: string | null;
};

/** The words a student marked "Understood" in lessons, newest first. */
export async function getWordBank(user: CurrentUser): Promise<BankWord[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("understood_words")
    .select("standard, item_id, kind")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  return (data ?? []).flatMap((row): BankWord[] => {
    const standard = String(row.standard);
    const id = String(row.item_id);
    if (standard === WORDS_SLUG) {
      const e = getExpressions().find((x) => x.id === id);
      return e ? [{ standard, id, kind: "expression" as const, word: e.term, meaning: e.meaning, example: e.example, from: null }] : [];
    }
    const t = getStandard(standard) ? getTerms(standard).find((x) => x.id === id) : undefined;
    return t
      ? [{ standard, id, kind: "term" as const, word: t.term, meaning: t.meaning, example: t.example, from: getStandard(standard)?.label ?? null }]
      : [];
  });
}
