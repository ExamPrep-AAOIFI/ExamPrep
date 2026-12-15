"use client";

import { BookA, MessageSquareQuote, Undo2 } from "lucide-react";
import { useState, useTransition } from "react";

import { forgetWord } from "@/app/profile/words/actions";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/list-row";
import type { BankWord } from "@/lib/profile/words";

/** The student's word bank: every word they marked "Understood" in a lesson. */
export function WordBank({ words }: { words: BankWord[] }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!words.length) {
    return (
      <div className="surface p-4 md:p-5">
        <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
          No words yet. In a lesson, tap an underlined word to see what it means, then tap <span className="font-medium text-foreground">Understood</span>. It
          will appear here and in your flashcards.
        </p>
      </div>
    );
  }

  return (
    <>
      {error ? <p role="alert" className="mb-3 text-sm text-invalid-strong">{error}</p> : null}
      <ul className="surface divide-y divide-hairline overflow-hidden">
        {words.map((w) => {
          const key = `${w.standard}:${w.id}`;
          return (
            <li key={key} id={w.id} className="flex scroll-mt-24 gap-3 px-4 py-3">
              <IconTile tone={w.kind === "term" ? "soft" : "gold"}>
                {w.kind === "term" ? <BookA /> : <MessageSquareQuote />}
              </IconTile>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-heading">
                  {w.word}
                  {w.from ? <span className="ml-2 text-xs font-normal text-muted-foreground">{w.from}</span> : null}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed">{w.meaning}</p>
                {w.example ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{w.example}</p> : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-3 mt-1 text-muted-foreground"
                  disabled={pending && busy === key}
                  onClick={() => {
                    setBusy(key);
                    setError(null);
                    start(async () => {
                      const problem = await forgetWord(w.standard, w.id);
                      if (problem) setError(problem);
                      setBusy(null);
                    });
                  }}
                >
                  <Undo2 aria-hidden />
                  {pending && busy === key ? "Removing…" : "Underline it again"}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
