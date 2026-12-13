"use client";

import { Check, LoaderCircle } from "lucide-react";
import { useActionState, useId } from "react";

import { assignReport, updateReportStatus, type ActionState } from "@/app/admin/reports/actions";
import { Button } from "@/components/ui/button";
import type { ReportStatus } from "@/lib/reports";
import { cn } from "@/lib/utils";

import { Field, selectClass, textareaClass } from "./admin-ui";

const CHOICES: { value: ReportStatus; label: string; hint: string }[] = [
  { value: "new", label: "New", hint: "Not looked at yet" },
  { value: "checking", label: "Checking", hint: "Someone is on it" },
  { value: "fixed", label: "Fixed", hint: "The student is told it was fixed" },
  { value: "rejected", label: "Rejected", hint: "The student is told we keep it as it is" },
];

function Result({ state, pending }: { state: ActionState; pending: boolean }) {
  if (pending) {
    return (
      <span role="status" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        Saving…
      </span>
    );
  }
  if (state.error) {
    return (
      <span role="alert" className="text-sm font-medium text-invalid-strong">
        {state.error}
      </span>
    );
  }
  if (state.saved) {
    return (
      <span role="status" className="inline-flex items-center gap-1.5 text-sm text-valid-strong">
        <Check aria-hidden className="size-4" />
        Saved
      </span>
    );
  }
  return null;
}

/** Status (New, Checking, Fixed, Rejected) and the note the student sees. */
export function ReportStatusForm({
  id,
  status,
  note,
}: {
  id: string;
  status: ReportStatus;
  note: string | null;
}) {
  const [state, action, pending] = useActionState(updateReportStatus, {});
  const uid = useId();
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="id" value={id} />
      <fieldset>
        <legend className="text-sm font-medium text-heading">Status</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {CHOICES.map((c) => (
            <label
              key={c.value}
              className={cn(
                "flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border border-border bg-card px-3.5 py-3 transition-colors",
                "has-[:checked]:border-primary has-[:checked]:bg-secondary/50 hover:border-primary/40",
              )}
            >
              <input
                type="radio"
                name="status"
                value={c.value}
                defaultChecked={status === c.value}
                className="mt-1 size-4 accent-[var(--primary)]"
              />
              <span>
                <span className="block font-medium text-heading">{c.label}</span>
                <span className="block text-xs text-muted-foreground">{c.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        id={`${uid}-note`}
        label="Note to the student (optional)"
        hint="Shown in their notification and in Profile → My reports."
      >
        <textarea
          id={`${uid}-note`}
          name="note"
          rows={3}
          maxLength={2000}
          defaultValue={note ?? ""}
          aria-describedby={`${uid}-note-hint`}
          className={textareaClass}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          Save status
        </Button>
        <Result state={state} pending={pending} />
      </div>
    </form>
  );
}

/** Admins: assign the report to a reviewer or admin (they get a notification). */
export function AssignForm({
  id,
  assignedTo,
  staff,
}: {
  id: string;
  assignedTo: string | null;
  staff: { id: string; name: string; role: string }[];
}) {
  const [state, action, pending] = useActionState(assignReport, {});
  const uid = useId();
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <input type="hidden" name="id" value={id} />
      <Field id={`${uid}-assignee`} label="Assigned to">
        <select id={`${uid}-assignee`} name="assignee" defaultValue={assignedTo ?? ""} className={selectClass}>
          <option value="">Nobody</option>
          {staff.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.role})
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        Assign
      </Button>
      <div className="sm:col-span-2">
        <Result state={state} pending={pending} />
      </div>
    </form>
  );
}
