"use client";

import { Play } from "lucide-react";
import { useActionState } from "react";

import { startMock, type StartMockState } from "@/app/practice/mock/actions";
import { StartQuizButton } from "@/components/learning/start-quiz-button";

/** "Start the mock exam" / "Continue": the server draws the questions. */
export function StartMockForm({ label, paper }: { label: string; paper?: number }) {
  const [state, action] = useActionState<StartMockState, FormData>(startMock, {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      {paper ? <input type="hidden" name="paper" value={paper} /> : null}
      <StartQuizButton>
        <Play aria-hidden />
        {label}
      </StartQuizButton>
      {state.error ? (
        <p role="alert" className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
