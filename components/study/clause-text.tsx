import { segmentClauses } from "@/lib/content/clauses";

import { WithArabic } from "./arabic";
import { ClauseChip } from "./clause-chip";

/**
 * A sentence with its "(2/1/1)" references shown as clause chips. Each chip
 * stays on the same line as the word before it, so it never wraps alone.
 */
export function ClauseText({ text }: { text: string }) {
  const segments = segmentClauses(text);
  return segments.map((segment, i) => {
    if (segment.kind === "clauses") {
      // Usually rendered together with the text before it.
      if (segments[i - 1]?.kind === "text") return null;
      return (
        <span key={i}>
          {segment.clauses.map((c) => (
            <ClauseChip key={c} clause={c} className="mr-1.5" />
          ))}
        </span>
      );
    }
    const next = segments[i + 1];
    if (next?.kind !== "clauses") return <WithArabic key={i} text={segment.value} />;

    // Split off the last word so it can travel with the chips.
    const match = /^([\s\S]*?)(\S+)$/.exec(segment.value);
    const head = match ? match[1] : "";
    const lastWord = match ? match[2] : segment.value;
    return (
      <span key={i}>
        <WithArabic text={head} />
        <span className="whitespace-nowrap">
          <WithArabic text={lastWord} />
          {next.clauses.map((c) => (
            <ClauseChip key={c} clause={c} className="ml-1.5" />
          ))}
        </span>
      </span>
    );
  });
}
