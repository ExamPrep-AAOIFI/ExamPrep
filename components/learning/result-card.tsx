import { Check, X } from "lucide-react";

import { ReportButton } from "@/components/report/report-button";
import { ClauseChip } from "@/components/study/clause-chip";
import { Badge } from "@/components/ui/badge";
import type { ResultItem } from "@/lib/learning/attempts";
import { cn } from "@/lib/utils";

const DIFFICULTY: Record<ResultItem["difficulty"], { label: string; className: string }> = {
  easy: { label: "Easy", className: "border-valid/40 bg-valid-soft text-valid-strong" },
  medium: { label: "Medium", className: "border-gold/50 bg-gold-soft text-gold-strong" },
  hard: { label: "Hard", className: "border-invalid/40 bg-invalid-soft text-invalid-strong" },
};

/**
 * One graded question on the results screen: the student's answer, the
 * correct one, the why notes, the explanation, the clause and the
 * difficulty (shown only now, after answering).
 */
export function ResultCard({
  item,
  number,
  standard,
  lesson,
  letters = false,
}: {
  item: ResultItem;
  number: number;
  standard: string;
  /** The question's lesson, or 0 for a mock exam question (mock.yaml). */
  lesson: number;
  /** Show A–D before the options (mock exams), except for true/false. */
  letters?: boolean;
}) {
  const difficulty = DIFFICULTY[item.difficulty];
  return (
    <article className="rounded-xl border border-border bg-card p-5 shadow-soft md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
            item.isCorrect ? "bg-valid-soft text-valid-strong" : "bg-invalid-soft text-invalid-strong",
          )}
        >
          {item.isCorrect ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
          {item.isCorrect ? "Correct" : "Incorrect"}
        </span>
        <Badge variant="outline" className={difficulty.className}>
          {difficulty.label}
        </Badge>
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">Q{number}</span>
      </div>
      <h3 className="mt-3 font-serif text-[1.1875rem] leading-snug font-semibold">{item.prompt}</h3>

      <ul className="mt-4 grid gap-2">
        {item.options.map((text, i) => {
          const isChosen = item.chosen === i;
          const isAnswer = item.correctIndex === i;
          return (
            <li
              key={i}
              className={cn(
                "rounded-lg border px-3.5 py-2.5 text-[1rem] leading-snug",
                isAnswer
                  ? "border-valid bg-valid-soft text-valid-strong"
                  : isChosen
                    ? "border-invalid bg-invalid-soft text-invalid-strong"
                    : "border-border text-muted-foreground",
              )}
            >
              <span className="flex items-start gap-2">
                {isAnswer ? (
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
                ) : isChosen ? (
                  <X aria-hidden className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <span aria-hidden className="size-4 shrink-0" />
                )}
                {letters && item.type !== "true_false" ? (
                  <span aria-hidden className="w-4 shrink-0 font-semibold">
                    {String.fromCharCode(65 + i)}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  {letters && item.type !== "true_false" ? (
                    <span className="sr-only">{`Option ${String.fromCharCode(65 + i)}: `}</span>
                  ) : null}
                  {text}
                  {isChosen || isAnswer ? (
                    <span className="mt-0.5 block text-xs font-semibold">
                      {isChosen && isAnswer
                        ? "Your answer · Correct answer"
                        : isChosen
                          ? "Your answer"
                          : "Correct answer"}
                    </span>
                  ) : null}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      {item.chosenWhy || item.correctWhy ? (
        <div className="mt-4 space-y-1.5 text-[0.9375rem] leading-relaxed">
          {item.chosenWhy ? (
            <p>
              <span className="font-semibold">Why {item.isCorrect ? "it is right" : "not"}: </span>
              {item.chosenWhy}
            </p>
          ) : null}
          {item.correctWhy ? (
            <p>
              <span className="font-semibold">Why the correct answer: </span>
              {item.correctWhy}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 rounded-lg border border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed text-foreground">
        <p>{item.explanation}</p>
        {item.clause ? (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-gold-strong">
            <span className="font-semibold">Clause</span>
            {item.clause.split(/[,;]/).map((c) => c.trim()).filter(Boolean).map((c) => (
              <ClauseChip key={c} clause={c} />
            ))}
          </p>
        ) : null}
      </div>

      <div className="-mb-2 mt-2 flex justify-end">
        <ReportButton
          className="-mr-2"
          where={`Question ${number}`}
          location={{ kind: "question", standard, lesson, questionId: item.id }}
        />
      </div>
    </article>
  );
}
