"use client";

import { CircleCheck, CircleX, Plus, Trash2 } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { parse as parseYaml } from "yaml";

import { ClauseChip } from "@/components/study/clause-chip";
import { KeyPointSectionCard } from "@/components/study/key-point-section";
import { LessonMarkdown } from "@/components/study/lesson-markdown";
import { TermCard } from "@/components/study/terms-browser";
import { Input } from "@/components/ui/input";
import {
  DIFFICULTIES,
  QUESTION_TYPES,
  type QuestionFields,
  type TermFields,
} from "@/lib/admin/content-files";
import type { EditTarget } from "@/lib/admin/edit-types";
import {
  validateCard,
  validateFrontMatter,
  validateKeyPointSection,
  validateQuestion,
  validateTerm,
} from "@/lib/admin/validate";
import type { Term } from "@/lib/content/types";
import { cn } from "@/lib/utils";

import { Field, selectClass, textareaClass } from "../admin-ui";
import { EditorFrame, type LinkableReport } from "./editor-frame";

type Common = {
  target: EditTarget;
  baseSha: string | null;
  reports: LinkableReport[];
  initialReportIds: string[];
  blocked: string | null;
  cancelHref: string;
};

const codeArea = cn(textareaClass, "font-mono text-sm leading-relaxed");
// Short fields grow with their text (where the browser supports it).
const growArea = cn(textareaClass, "field-sizing-content");

// --- Markdown parts: a lesson card, lesson details, a key-points section -------

export function MarkdownEditor({
  initial,
  mode,
  standardSlug,
  keyPointNumber,
  ...common
}: Common & {
  initial: string;
  mode: "card" | "details" | "keyPoint";
  standardSlug: string;
  keyPointNumber?: number;
}) {
  const uid = useId();
  const [text, setText] = useState(initial);
  const check = useMemo(
    () =>
      mode === "card" ? validateCard(text) : mode === "details" ? validateFrontMatter(text) : validateKeyPointSection(text),
    [mode, text],
  );
  const label =
    mode === "card" ? "Card (Markdown)" : mode === "details" ? "Lesson details (YAML front matter)" : "Section (Markdown)";
  const hint =
    mode === "card"
      ? "Keep the first line, the card marker. Callouts: > [!plain] Term, > [!valid], > [!invalid], > [!basis], > [!mistake], > [!example]. Checkpoints: a ```checkpoint block."
      : mode === "details"
        ? "id, standard, order, title, covers (clauses), status, estimated_minutes, goals."
        : "A ## title, then one line per point starting with “- ”. Clauses in brackets, e.g. (2/1/3).";

  return (
    <EditorFrame
      {...common}
      value={text}
      changed={text !== initial}
      check={check}
      form={
        <Field id={`${uid}-text`} label={label} hint={hint}>
          <textarea
            id={`${uid}-text`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={mode === "details" ? 14 : 22}
            spellCheck
            aria-describedby={`${uid}-text-hint`}
            className={codeArea}
          />
        </Field>
      }
      preview={
        mode === "card" ? (
          <article className="mx-auto max-w-[65ch]">
            <LessonMarkdown markdown={text.trim() ? text : "_Empty card._"} preview />
          </article>
        ) : mode === "details" ? (
          <DetailsPreview yaml={text} />
        ) : (
          <KeyPointPreview text={text} slug={standardSlug} number={keyPointNumber ?? 1} />
        )
      }
    />
  );
}

function DetailsPreview({ yaml }: { yaml: string }) {
  let data: Record<string, unknown> | null = null;
  try {
    data = parseYaml(yaml) as Record<string, unknown>;
  } catch {
    data = null;
  }
  if (!data || typeof data !== "object") {
    return <p className="text-muted-foreground">The YAML is not valid yet.</p>;
  }
  const covers = Array.isArray(data.covers) ? data.covers.map(String) : [];
  const goals = Array.isArray(data.goals) ? data.goals.map(String) : [];
  return (
    <header className="mx-auto max-w-[65ch]">
      <h1 className="text-[1.875rem] leading-[1.15] font-semibold tracking-tight">{String(data.title ?? "")}</h1>
      <p className="mt-3 text-[0.9375rem] text-muted-foreground">
        About {String(data.estimated_minutes ?? "?")} min · status {String(data.status ?? "?")}
      </p>
      {covers.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <span className="mr-1">Covers</span>
          {covers.map((c) => (
            <ClauseChip key={c} clause={c} />
          ))}
        </div>
      ) : null}
      {goals.length ? (
        <>
          <h2 className="mt-8 font-sans text-[0.9375rem] font-semibold text-heading">Lesson objectives</h2>
          <ul className="mt-3 space-y-2.5">
            {goals.map((g) => (
              <li key={g} className="flex gap-3 leading-snug">
                <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </header>
  );
}

function KeyPointPreview({ text, slug, number }: { text: string; slug: string; number: number }) {
  const title = /^##\s+(.+?)\s*$/m.exec(text)?.[1] ?? "";
  const points = [...text.matchAll(/^[-*]\s+(.+)$/gm)].map((m) => m[1].trim());
  return <KeyPointSectionCard slug={slug} number={number} title={title} points={points} preview />;
}

// --- Terms -----------------------------------------------------------------

export function TermEditor({
  initial,
  term,
  standardLabel,
  ...common
}: Common & {
  initial: TermFields;
  /** The rest of the card (clauses, related, opposite), unchanged by this form. */
  term: Term;
  standardLabel: string;
}) {
  const uid = useId();
  const [f, setF] = useState<TermFields>(initial);
  const check = useMemo(() => validateTerm(f), [f]);
  const set = (key: keyof TermFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((v) => ({ ...v, [key]: e.target.value }));
  const preview: Term = {
    ...term,
    term: f.term || "Term",
    arabic: f.arabic || undefined,
    category: f.category,
    meaning: f.meaning,
    example: f.example || undefined,
    nonExample: f.non_example || undefined,
    search: f.search.split(",").map((x) => x.trim()),
  };
  return (
    <EditorFrame
      {...common}
      value={f}
      changed={JSON.stringify(f) !== JSON.stringify(initial)}
      check={check}
      form={
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${uid}-term`} label="Term">
              <Input id={`${uid}-term`} value={f.term} onChange={set("term")} />
            </Field>
            <Field id={`${uid}-arabic`} label="Arabic">
              <Input id={`${uid}-arabic`} dir="rtl" lang="ar" value={f.arabic} onChange={set("arabic")} className="font-arabic text-lg" />
            </Field>
          </div>
          <Field id={`${uid}-category`} label="Kind">
            <select id={`${uid}-category`} value={f.category} onChange={set("category")} className={selectClass}>
              <option value="arabic">Arabic term</option>
              <option value="finance">Finance term</option>
            </select>
          </Field>
          <Field id={`${uid}-meaning`} label="Meaning">
            <textarea id={`${uid}-meaning`} rows={3} value={f.meaning} onChange={set("meaning")} className={growArea} />
          </Field>
          <Field id={`${uid}-example`} label="Example">
            <textarea id={`${uid}-example`} rows={2} value={f.example} onChange={set("example")} className={growArea} />
          </Field>
          <Field id={`${uid}-non`} label="Not an example">
            <textarea id={`${uid}-non`} rows={2} value={f.non_example} onChange={set("non_example")} className={growArea} />
          </Field>
          <Field id={`${uid}-search`} label="Search spellings" hint="Plain spellings, separated by commas (e.g. sarf, currency exchange).">
            <Input id={`${uid}-search`} value={f.search} onChange={set("search")} aria-describedby={`${uid}-search-hint`} />
          </Field>
        </>
      }
      preview={<TermCard term={preview} standard={common.target.standard} standardLabel={standardLabel} onShowTerm={() => {}} preview />}
    />
  );
}

// --- Quiz questions --------------------------------------------------------

const TYPE_LABELS: Record<QuestionFields["type"], string> = {
  true_false: "True or false",
  mcq: "Multiple choice",
  which_clause: "Which clause",
  scenario: "Scenario",
};

export function QuestionEditor({
  initial,
  sections,
  mockLessons,
  ...common
}: Common & {
  initial: QuestionFields;
  sections: string[];
  /** Mock exam questions: the standard's lesson titles (to choose the lesson). */
  mockLessons?: string[];
}) {
  const uid = useId();
  const [q, setQ] = useState<QuestionFields>(() =>
    initial.type !== "true_false" && initial.options.length === 0
      ? { ...initial, options: Array.from({ length: 4 }, (_, i) => ({ text: "", correct: i === 0, why: "" })) }
      : initial,
  );
  const check = useMemo(
    () => validateQuestion(q, sections, mockLessons ? { lessonCount: mockLessons.length } : undefined),
    [q, sections, mockLessons],
  );
  const set = (key: keyof QuestionFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setQ((v) => ({ ...v, [key]: e.target.value }));
  const setOption = (i: number, patch: Partial<QuestionFields["options"][number]>) =>
    setQ((v) => ({
      ...v,
      options: v.options.map((o, j) => (j === i ? { ...o, ...patch } : patch.correct ? { ...o, correct: false } : o)),
    }));
  const changeType = (type: QuestionFields["type"]) =>
    setQ((v) => ({
      ...v,
      type,
      options:
        type !== "true_false" && v.options.length === 0
          ? Array.from({ length: 4 }, (_, i) => ({ text: "", correct: i === 0, why: "" }))
          : v.options,
    }));

  return (
    <EditorFrame
      {...common}
      value={q}
      changed={JSON.stringify(q) !== JSON.stringify(initial)}
      check={check}
      form={
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${uid}-type`} label="Type">
              <select
                id={`${uid}-type`}
                value={q.type}
                onChange={(e) => changeType(e.target.value as QuestionFields["type"])}
                className={selectClass}
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id={`${uid}-difficulty`} label="Difficulty">
              <select id={`${uid}-difficulty`} value={q.difficulty} onChange={set("difficulty")} className={selectClass}>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d[0].toUpperCase() + d.slice(1)}
                  </option>
                ))}
              </select>
            </Field>
            <Field id={`${uid}-clause`} label="Clause" hint="For example 2/1/3, or Section 1 (Scope).">
              <Input id={`${uid}-clause`} value={q.clause} onChange={set("clause")} aria-describedby={`${uid}-clause-hint`} />
            </Field>
            {mockLessons ? (
              <Field id={`${uid}-lesson`} label="Lesson">
                <select
                  id={`${uid}-lesson`}
                  value={q.lesson ?? ""}
                  onChange={(e) => setQ((v) => ({ ...v, lesson: e.target.value ? Number(e.target.value) : null }))}
                  className={selectClass}
                >
                  {q.lesson == null ? <option value="">Choose…</option> : null}
                  {mockLessons.map((title, i) => (
                    <option key={i} value={i + 1}>
                      Lesson {i + 1}: {title}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field id={`${uid}-section`} label="Lesson part to re-read">
              <select id={`${uid}-section`} value={q.section} onChange={set("section")} className={selectClass}>
                {sections.includes(q.section) ? null : <option value={q.section}>{q.section || "Choose…"}</option>}
                {sections.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field id={`${uid}-prompt`} label="Question">
            <textarea id={`${uid}-prompt`} rows={3} value={q.prompt} onChange={set("prompt")} className={growArea} />
          </Field>

          {q.type === "true_false" ? (
            <fieldset>
              <legend className="text-sm font-medium text-heading">Answer</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[true, false].map((value) => (
                  <label
                    key={String(value)}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3.5 has-[:checked]:border-primary has-[:checked]:bg-secondary/50"
                  >
                    <input
                      type="radio"
                      name={`${uid}-answer`}
                      checked={q.answer === value}
                      onChange={() => setQ((v) => ({ ...v, answer: value }))}
                      className="size-4 accent-[var(--primary)]"
                    />
                    {value ? "True" : "False"}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <fieldset className="grid gap-3">
              <legend className="text-sm font-medium text-heading">Options (exactly 4, one correct)</legend>
              {q.options.map((o, i) => (
                <div key={i} className={cn("grid gap-2 rounded-lg border p-3", o.correct ? "border-valid/60 bg-valid-soft/50" : "border-border")}>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-heading">
                      <input
                        type="radio"
                        name={`${uid}-correct`}
                        checked={o.correct}
                        onChange={() => setOption(i, { correct: true })}
                        className="size-4 accent-[var(--primary)]"
                      />
                      Option {i + 1} {o.correct ? "(correct)" : ""}
                    </label>
                    {q.options.length > 4 ? (
                      <button
                        type="button"
                        onClick={() => setQ((v) => ({ ...v, options: v.options.filter((_, j) => j !== i) }))}
                        className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"
                        aria-label={`Remove option ${i + 1}`}
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    ) : null}
                  </div>
                  <label className="sr-only" htmlFor={`${uid}-o${i}`}>
                    Option {i + 1} text
                  </label>
                  <textarea
                    id={`${uid}-o${i}`}
                    rows={2}
                    value={o.text}
                    placeholder="Option text"
                    onChange={(e) => setOption(i, { text: e.target.value })}
                    className={growArea}
                  />
                  <label className="sr-only" htmlFor={`${uid}-w${i}`}>
                    Why option {i + 1} is right or wrong
                  </label>
                  <textarea
                    id={`${uid}-w${i}`}
                    rows={2}
                    value={o.why}
                    placeholder="Why it is right or wrong"
                    onChange={(e) => setOption(i, { why: e.target.value })}
                    className={growArea}
                  />
                </div>
              ))}
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border px-3.5 py-2.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-secondary/50">
                <input
                  type="checkbox"
                  checked={!q.shuffle_options}
                  onChange={(e) => setQ((v) => ({ ...v, shuffle_options: !e.target.checked }))}
                  className="mt-0.5 size-4 accent-[var(--primary)]"
                />
                <span>
                  <span className="block font-medium text-heading">Keep the option order (A–D)</span>
                  <span className="block text-muted-foreground">
                    Needed when an option says “All of the above”, “(a) and (b)” or “None of the above”.
                  </span>
                </span>
              </label>
              {q.options.length < 4 ? (
                <button
                  type="button"
                  onClick={() => setQ((v) => ({ ...v, options: [...v.options, { text: "", correct: false, why: "" }] }))}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm font-medium hover:bg-secondary/40"
                >
                  <Plus aria-hidden className="size-4" />
                  Add an option
                </button>
              ) : null}
            </fieldset>
          )}

          <Field id={`${uid}-explanation`} label="Explanation (shown after answering)">
            <textarea id={`${uid}-explanation`} rows={3} value={q.explanation} onChange={set("explanation")} className={growArea} />
          </Field>
        </>
      }
      preview={<QuestionPreview q={q} />}
    />
  );
}

/** The question as in the quiz, then as on the results screen. */
function QuestionPreview({ q }: { q: QuestionFields }) {
  const options = q.type === "true_false" ? [{ text: "True", correct: q.answer, why: "" }, { text: "False", correct: !q.answer, why: "" }] : q.options;
  return (
    <div className="mx-auto grid max-w-[65ch] gap-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          In the quiz{q.type !== "true_false" ? (q.shuffle_options ? " (options shuffled)" : " (fixed order)") : ""}
        </p>
        <p className="mt-2 text-[1.0625rem] leading-relaxed font-medium text-heading">{q.prompt || "Your question"}</p>
        <ul className="mt-3 grid gap-2">
          {options.map((o, i) => (
            <li key={i} className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-[0.9375rem]">
              <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border border-input text-xs font-semibold text-muted-foreground">
                {String.fromCharCode(65 + i)}
              </span>
              {o.text || `Option ${i + 1}`}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">On the results screen</p>
        <ul className="mt-3 grid gap-2">
          {options.map((o, i) => (
            <li
              key={i}
              className={cn("rounded-lg border px-3.5 py-2.5 text-[0.9375rem]", o.correct ? "border-valid/60 bg-valid-soft" : "border-border")}
            >
              <span className="flex gap-2">
                {o.correct ? (
                  <CircleCheck aria-label="Correct" className="mt-0.5 size-4 shrink-0 text-valid-strong" />
                ) : (
                  <CircleX aria-label="Wrong" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <span>
                  <span className="block text-heading">{o.text || `Option ${i + 1}`}</span>
                  {o.why ? <span className="mt-0.5 block text-sm text-muted-foreground">{o.why}</span> : null}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {q.explanation ? (
          <p className="mt-3 border-l-2 border-info pl-3 text-[0.9375rem] leading-relaxed">
            <span className="font-semibold text-info-strong">Explanation: </span>
            {q.explanation}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-muted-foreground">
          {q.difficulty[0].toUpperCase() + q.difficulty.slice(1)} · Clause {q.clause || "—"}
        </p>
      </div>
    </div>
  );
}
