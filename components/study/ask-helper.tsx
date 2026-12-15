"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useId, useState, useTransition } from "react";

import { askHelper, helperQuestionsLeft } from "@/app/ai/actions";
import { Button } from "@/components/ui/button";
import { AI_DAILY_LIMIT, AI_QUESTION_MAX } from "@/lib/ai/settings";
import { cn } from "@/lib/utils";

/** **bold** and "- " bullets, the only formatting the helper uses. */
function Answer({ text }: { text: string }) {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part.replace(/\*/g, ""),
    );
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-2 text-[0.9375rem] leading-relaxed">
      {blocks.map((block, i) => {
        const lines = block.split("\n").filter(Boolean);
        if (lines.every((l) => /^\s*[-•*]\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*[-•*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </div>
  );
}

/**
 * "Ask about this card": the AI study helper, on lesson cards only (never on
 * quiz, test or mock pages). It answers from this card's text.
 */
export function AskHelper({
  standard,
  lesson,
  cardKey,
  open,
}: {
  standard: string;
  lesson: number;
  cardKey: string;
  open: boolean;
}) {
  const id = useId();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open || left !== null) return;
    let cancelled = false;
    helperQuestionsLeft()
      .then((n) => !cancelled && setLeft(n))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, left]);

  if (!open) return null;

  return (
    <div id={id} className="mt-2 rounded-xl border border-hairline bg-card p-3 md:p-4">
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setMessage(null);
          start(async () => {
            const result = await askHelper({ standard, lesson, cardKey, question });
            if (typeof result.left === "number") setLeft(result.left);
            if (result.ok) {
              setAnswer(result.answer);
            } else {
              setMessage(result.message);
            }
          });
        }}
      >
        <label htmlFor={`${id}-q`} className="flex items-center gap-2 text-sm font-medium text-heading">
          <Sparkles aria-hidden className="size-4 text-primary" />
          Ask the study helper about this card
        </label>
        <textarea
          id={`${id}-q`}
          value={question}
          maxLength={AI_QUESTION_MAX}
          rows={3}
          placeholder="For example: what is the difference between a forward and futures?"
          onChange={(e) => setQuestion(e.target.value)}
          className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={pending || question.trim().length < 3 || left === 0}>
            {pending ? "Thinking… (up to a minute)" : "Ask"}
          </Button>
          <span className="text-xs text-muted-foreground">
            {left === null ? `Up to ${AI_DAILY_LIMIT} questions a day` : `${left} of ${AI_DAILY_LIMIT} questions left today`}
          </span>
        </div>
      </form>
      {message ? (
        <p role="alert" className="mt-3 text-sm text-invalid-strong">
          {message}
        </p>
      ) : null}
      {answer ? (
        <div aria-live="polite" className={cn("mt-4 border-l-2 border-primary pl-3")}>
          <Answer text={answer} />
        </div>
      ) : null}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        The helper answers from this card only, and AI can make mistakes: check its answer against the lesson and the
        clause. Please don&apos;t include personal details in your question.
      </p>
    </div>
  );
}
