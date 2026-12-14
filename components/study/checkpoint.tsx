"use client";

import { CircleCheck, CircleHelp, CircleX, RotateCcw } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import type { CheckpointData } from "@/lib/content/cards";
import { cn } from "@/lib/utils";

const LETTERS = "ABCDEFGH";

/**
 * A practice question inside a lesson. Checkpoints are not graded, so the
 * answer is checked here in the browser (quiz questions never are).
 */
export function Checkpoint({ data }: { data: CheckpointData | null }) {
  if (!data) {
    return (
      <p className="my-6 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        This checkpoint could not be loaded.
      </p>
    );
  }
  // Older saved pages have no `kind`: they are multiple choice.
  const kind = (data as { kind?: string }).kind ?? "mcq";
  if (kind === "matching") return <MatchingCheckpoint data={data as MatchingData} />;
  if (kind === "short_answer") return <ShortAnswerCheckpoint data={data as ShortAnswerData} />;
  return <ChoiceCheckpoint data={data as ChoiceData} />;
}

type ChoiceData = Extract<CheckpointData, { options: unknown }>;
type MatchingData = Extract<CheckpointData, { kind: "matching" }>;
type ShortAnswerData = Extract<CheckpointData, { kind: "short_answer" }>;

const KIND_LABELS: Record<string, string> = {
  true_false: "True or false",
  fill_blank: "Fill in the blank",
  matching: "Match them up",
  short_answer: "In your own words",
};

function CheckpointHeader({ kind }: { kind?: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
      <CircleHelp aria-hidden className="size-4" strokeWidth={2.25} />
      Checkpoint
      <span className="font-medium tracking-normal text-muted-foreground normal-case">
        {kind && KIND_LABELS[kind] ? `${KIND_LABELS[kind]} · ` : ""}practice, not graded
      </span>
    </p>
  );
}

function Feedback({ right, explanation, label }: { right: boolean; explanation: string; label?: string }) {
  return (
    <div
      className={cn(
        "mt-5 animate-fade-in rounded-lg border-l-[3px] px-4 py-3.5",
        right ? "border-valid bg-valid-soft" : "border-invalid bg-invalid-soft",
      )}
    >
      <p className={cn("flex items-center gap-2 font-semibold", right ? "text-valid-strong" : "text-invalid-strong")}>
        {right ? <CircleCheck aria-hidden className="size-5" /> : <CircleX aria-hidden className="size-5" />}
        {label ?? (right ? "Correct" : "Not quite")}
      </p>
      {explanation ? <p className="mt-1.5 text-[0.9375em] leading-relaxed text-foreground/90">{explanation}</p> : null}
    </div>
  );
}

function ChoiceCheckpoint({ data }: { data: ChoiceData }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const id = useId();
  const answered = chosen !== null;
  const right = answered && data.options[chosen].correct;

  return (
    <div
      role="group"
      aria-labelledby={`${id}-q`}
      className="my-8 rounded-xl bg-secondary/50 p-5 md:p-6"
    >
      <CheckpointHeader kind={data.kind} />
      {data.scenario ? (
        <p className="mt-3 rounded-lg bg-background/70 px-4 py-3 text-[0.9375em] leading-relaxed">{data.scenario}</p>
      ) : null}
      <p
        id={`${id}-q`}
        className="mt-3 font-serif text-[1.125em] leading-snug font-semibold text-heading"
      >
        {data.kind === "fill_blank" ? fillBlank(data.question, answered ? data.options[chosen].text : null) : data.question}
      </p>

      <ul className="mt-5 space-y-2.5">
        {data.options.map((option, i) => {
          const isChosen = chosen === i;
          const showRight = answered && option.correct;
          const showWrong = isChosen && !option.correct;
          return (
            <li key={i}>
              <button
                type="button"
                disabled={answered}
                aria-pressed={isChosen}
                onClick={() => setChosen(i)}
                className={cn(
                  "flex min-h-12 w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-[0.9375em] leading-snug transition-[border-color,background-color,transform] duration-200",
                  !answered &&
                    "border-border bg-background hover:border-primary/50 hover:bg-secondary/50 active:scale-[0.99]",
                  answered && !showRight && !showWrong && "border-border/60 bg-background opacity-70",
                  showRight && "border-valid bg-valid-soft text-valid-strong",
                  showWrong && "border-invalid bg-invalid-soft text-invalid-strong",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-px grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                    showRight
                      ? "border-valid bg-valid text-background"
                      : showWrong
                        ? "border-invalid bg-invalid text-background"
                        : "border-border text-muted-foreground",
                  )}
                >
                  {showRight ? (
                    <CircleCheck className="size-4" strokeWidth={2.5} />
                  ) : showWrong ? (
                    <CircleX className="size-4" strokeWidth={2.5} />
                  ) : (
                    LETTERS[i]
                  )}
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  {option.text}
                  {showRight ? <span className="sr-only"> (correct answer)</span> : null}
                  {showWrong ? <span className="sr-only"> (your answer, incorrect)</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite">{answered ? <Feedback right={right} explanation={data.explanation} /> : null}</div>

      {answered ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 -ml-2 text-muted-foreground"
          onClick={() => setChosen(null)}
        >
          <RotateCcw aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/** "Exchange must be ___ ." with the chosen word in place once answered. */
function fillBlank(sentence: string, word: string | null): React.ReactNode {
  const [before, ...rest] = sentence.split("___");
  return (
    <>
      {before}
      <span
        className={cn(
          "mx-0.5 inline-block min-w-16 border-b-2 px-1 text-center",
          word ? "border-primary text-primary" : "border-muted-foreground/60",
        )}
      >
        {word ?? <span className="sr-only">blank</span>}
      </span>
      {rest.join("___")}
    </>
  );
}

function MatchingCheckpoint({ data }: { data: MatchingData }) {
  const id = useId();
  // A fixed, mixed order for the choices (the same on server and browser).
  const rights = useMemo(
    () => data.pairs.map((p, i) => ({ text: p.right, pair: i })).sort((a, b) => a.text.localeCompare(b.text)),
    [data.pairs],
  );
  const [links, setLinks] = useState<Record<number, number>>({}); // left index → pair index chosen
  const [checked, setChecked] = useState(false);
  const done = data.pairs.every((_, i) => links[i] !== undefined);
  const allRight = data.pairs.every((_, i) => links[i] === i);

  return (
    <div role="group" aria-labelledby={`${id}-q`} className="my-8 rounded-xl bg-secondary/50 p-5 md:p-6">
      <CheckpointHeader kind="matching" />
      <p id={`${id}-q`} className="mt-3 font-serif text-[1.125em] leading-snug font-semibold text-heading">
        {data.question}
      </p>
      <ul className="mt-5 space-y-3">
        {data.pairs.map((p, i) => {
          const ok = checked && links[i] === i;
          const bad = checked && links[i] !== i;
          return (
            <li
              key={i}
              className={cn(
                "rounded-lg border bg-background px-4 py-3",
                ok ? "border-valid bg-valid-soft" : bad ? "border-invalid bg-invalid-soft" : "border-border",
              )}
            >
              <label htmlFor={`${id}-${i}`} className="block font-semibold text-heading">
                {p.left}
              </label>
              <select
                id={`${id}-${i}`}
                disabled={checked}
                value={links[i] ?? ""}
                onChange={(e) => setLinks((prev) => ({ ...prev, [i]: Number(e.target.value) }))}
                className="mt-2 h-11 w-full rounded-lg border border-input bg-card px-3 text-[0.9375em]"
              >
                <option value="" disabled>
                  Choose its match
                </option>
                {rights.map((r) => (
                  <option key={r.pair} value={r.pair}>
                    {r.text}
                  </option>
                ))}
              </select>
              {bad ? <p className="mt-1.5 text-sm text-invalid-strong">Match: {p.right}</p> : null}
            </li>
          );
        })}
      </ul>
      {!checked ? (
        <Button type="button" className="mt-5" disabled={!done} onClick={() => setChecked(true)}>
          Check
        </Button>
      ) : null}
      <div aria-live="polite">
        {checked ? (
          <Feedback right={allRight} label={allRight ? "All matched" : "Some pairs are off"} explanation={data.explanation} />
        ) : null}
      </div>
      {checked ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 -ml-2 text-muted-foreground"
          onClick={() => {
            setLinks({});
            setChecked(false);
          }}
        >
          <RotateCcw aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

function ShortAnswerCheckpoint({ data }: { data: ShortAnswerData }) {
  const id = useId();
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  return (
    <div role="group" aria-labelledby={`${id}-q`} className="my-8 rounded-xl bg-secondary/50 p-5 md:p-6">
      <CheckpointHeader kind="short_answer" />
      <p id={`${id}-q`} className="mt-3 font-serif text-[1.125em] leading-snug font-semibold text-heading">
        {data.question}
      </p>
      <label htmlFor={`${id}-a`} className="sr-only">
        Your answer
      </label>
      <textarea
        id={`${id}-a`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder="Write your answer here. It stays on this screen only."
        className="mt-4 w-full resize-y rounded-lg border border-input bg-background px-3.5 py-2.5 text-[0.9375em] leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
      />
      {!shown ? (
        <Button type="button" className="mt-3" onClick={() => setShown(true)}>
          Compare with the model answer
        </Button>
      ) : (
        <div aria-live="polite" className="mt-5 animate-fade-in rounded-lg border-l-[3px] border-valid bg-valid-soft px-4 py-3.5">
          <p className="font-semibold text-valid-strong">Model answer</p>
          <p className="mt-1.5 text-[0.9375em] leading-relaxed">{data.model}</p>
          {data.explanation ? <p className="mt-2 text-[0.9375em] leading-relaxed text-foreground/90">{data.explanation}</p> : null}
          <p className="mt-2 text-sm text-muted-foreground">Did yours cover the same points? Nothing is marked or saved.</p>
        </div>
      )}
    </div>
  );
}
