"use client";

import { AlertTriangle, CircleCheck, Eye, LoaderCircle, PencilLine, Send, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";

import { submitEdit } from "@/app/admin/content/actions";
import { Button } from "@/components/ui/button";
import type { EditTarget, EditValue } from "@/lib/admin/edit-types";
import { COPYRIGHT_REMINDER } from "@/lib/admin/settings";
import type { Check } from "@/lib/admin/validate";
import { cn } from "@/lib/utils";

import { Field, textareaClass } from "../admin-ui";

export type LinkableReport = { id: string; label: string; message: string };

/** The copyright reminder, above every editor form. */
export function CopyrightReminder() {
  return (
    <p className="flex gap-2.5 rounded-xl border border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed text-gold-strong">
      <AlertTriangle aria-hidden className="mt-0.5 size-4.5 shrink-0" />
      <span className="font-medium">{COPYRIGHT_REMINDER}</span>
    </p>
  );
}

/**
 * The shared editor layout: the form and a live preview side by side from
 * `lg` (a tab switch on phones and tablets), linked reports, a short note
 * for the reviewer, the validation result and Submit.
 */
export function EditorFrame({
  target,
  baseSha,
  value,
  changed,
  check,
  form,
  preview,
  reports,
  initialReportIds,
  blocked,
  cancelHref,
}: {
  target: EditTarget;
  baseSha: string | null;
  value: EditValue;
  changed: boolean;
  check: Check;
  form: React.ReactNode;
  preview: React.ReactNode;
  reports: LinkableReport[];
  initialReportIds: string[];
  /** Why submitting is not possible here (missing token or secret key). */
  blocked: string | null;
  cancelHref: string;
}) {
  const uid = useId();
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [linked, setLinked] = useState<string[]>(initialReportIds);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result = await submitEdit({ target, value, baseSha, reportIds: linked, summary });
      if (result && !result.ok) setError(result.error);
    });
  };

  const canSubmit = !blocked && changed && check.errors.length === 0 && !pending;

  return (
    <div className="grid gap-5">
      <CopyrightReminder />

      {/* Phones and tablets: switch between the form and the preview. */}
      <div role="tablist" aria-label="Editor view" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 lg:hidden">
        {(["edit", "preview"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            aria-controls={`${uid}-${t}`}
            onClick={() => setTab(t)}
            className={cn(
              "flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
              tab === t ? "bg-card text-heading shadow-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t === "edit" ? <PencilLine aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
            {t === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div id={`${uid}-edit`} className={cn("grid gap-5", tab !== "edit" && "hidden lg:grid")}>
          <div className="surface grid gap-4 p-4 md:p-5">{form}</div>
        </div>
        <section
          id={`${uid}-preview`}
          aria-label="Preview"
          className={cn("min-w-0 lg:sticky lg:top-6", tab !== "preview" && "hidden lg:block")}
        >
          <h2 className="mb-3 hidden px-1 font-sans text-[0.9375rem] font-semibold text-heading lg:block">
            Preview, as students see it
          </h2>
          <div className="max-h-none overflow-x-hidden rounded-xl border border-dashed border-border bg-background p-3 sm:p-5 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
            {preview}
          </div>
        </section>
      </div>

      <div className="surface grid gap-4 p-4 md:p-5">
        {reports.length > 0 ? (
          <fieldset>
            <legend className="text-sm font-medium text-heading">Fixes these reports</legend>
            <p className="mt-0.5 text-xs text-muted-foreground">They are marked Fixed (and the students told) when the edit is merged.</p>
            <ul className="mt-2 grid gap-2">
              {reports.map((r) => (
                <li key={r.id}>
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border px-3.5 py-2.5 has-[:checked]:border-primary has-[:checked]:bg-secondary/40">
                    <input
                      type="checkbox"
                      checked={linked.includes(r.id)}
                      onChange={(e) =>
                        setLinked((list) => (e.target.checked ? [...list, r.id] : list.filter((x) => x !== r.id)))
                      }
                      className="mt-1 size-4 accent-[var(--primary)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-heading">{r.label}</span>
                      <span className="line-clamp-2 block text-sm text-muted-foreground">{r.message}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}

        <Field id={`${uid}-summary`} label="Note for the reviewer (optional)" hint="What you changed and why.">
          <textarea
            id={`${uid}-summary`}
            rows={2}
            maxLength={1000}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            aria-describedby={`${uid}-summary-hint`}
            className={textareaClass}
          />
        </Field>

        <CheckList check={check} changed={changed} />

        {blocked ? (
          <p role="status" className="rounded-lg border border-warning bg-warning-soft px-3.5 py-2.5 text-sm text-warning-strong">
            {blocked}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm font-medium text-invalid-strong">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button asChild variant="ghost">
            <Link href={cancelHref}>Cancel</Link>
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />}
            {pending ? "Opening a pull request…" : "Submit for review"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The validation result: errors block Submit, warnings don't. */
function CheckList({ check, changed }: { check: Check; changed: boolean }) {
  if (check.errors.length === 0 && check.warnings.length === 0) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-valid-strong">
        <CircleCheck aria-hidden className="size-4" />
        {changed ? "Looks good. Ready to submit." : "No changes yet."}
      </p>
    );
  }
  return (
    <div role="status" aria-live="polite" className="grid gap-1.5 text-sm">
      {check.errors.map((e) => (
        <p key={e} className="flex gap-2 text-invalid-strong">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {e}
        </p>
      ))}
      {check.warnings.map((w) => (
        <p key={w} className="flex gap-2 text-warning-strong">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          Check: {w}
        </p>
      ))}
    </div>
  );
}
