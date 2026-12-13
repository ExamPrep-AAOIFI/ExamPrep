"use client";

import { TermCard } from "@/components/study/terms-browser";
import type { Term } from "@/lib/content/types";

/** A standard's terms as students see them, for the staff preview (no Report buttons). */
export function TermPreviewList({ terms, standard, standardLabel }: { terms: Term[]; standard: string; standardLabel: string }) {
  return (
    <ul className="grid gap-4">
      {terms.map((term) => (
        <li key={term.id} id={`term-${term.id}`} className="flex scroll-mt-24">
          <TermCard term={term} standard={standard} standardLabel={standardLabel} onShowTerm={() => {}} preview />
        </li>
      ))}
    </ul>
  );
}
