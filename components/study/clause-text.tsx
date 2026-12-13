import { segmentClauses } from "@/lib/content/clauses";

import { WithArabic } from "./arabic";
import { ClauseChip } from "./clause-chip";

/** A sentence with its "(2/1/1)" references shown as clause chips. */
export function ClauseText({ text }: { text: string }) {
  return segmentClauses(text).map((segment, i) =>
    segment.kind === "text" ? (
      <WithArabic key={i} text={segment.value} />
    ) : (
      <span key={i} className="whitespace-nowrap">
        {segment.clauses.map((c) => (
          <ClauseChip key={c} clause={c} className="ml-1.5" />
        ))}
      </span>
    ),
  );
}
