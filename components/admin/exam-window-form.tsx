"use client";

import { Trash2 } from "lucide-react";
import { useActionState } from "react";

import { deleteExamWindow, saveExamWindow, type WindowFormState } from "@/app/admin/exam-windows/actions";
import { Field } from "@/components/admin/admin-ui";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type WindowValues = {
  id: string;
  label: string;
  examDate: string;
  registrationDeadline: string | null;
  note: string | null;
};

/** Add a CPSS window (no `values`) or edit one, with Delete. */
export function ExamWindowForm({ values }: { values?: WindowValues }) {
  const [state, action] = useActionState<WindowFormState, FormData>(saveExamWindow, {});
  const key = values?.id ?? "new";
  return (
    <form action={action} className="grid gap-4">
      {values ? <input type="hidden" name="id" value={values.id} /> : null}
      <Field id={`${key}-label`} label="Label" hint="As students see it, such as “March 2027”.">
        <Input id={`${key}-label`} name="label" required maxLength={60} defaultValue={values?.label ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${key}-exam`} label="Exam date">
          <Input id={`${key}-exam`} name="exam_date" type="date" required defaultValue={values?.examDate ?? ""} />
        </Field>
        <Field id={`${key}-deadline`} label="Registration deadline" hint="Reminders go out 7 days and 1 day before.">
          <Input id={`${key}-deadline`} name="registration_deadline" type="date" defaultValue={values?.registrationDeadline ?? ""} />
        </Field>
      </div>
      <Field id={`${key}-note`} label="Note (optional)">
        <Input id={`${key}-note`} name="note" maxLength={200} defaultValue={values?.note ?? ""} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <StartQuizButton pendingLabel="Saving…">{values ? "Save changes" : "Add window"}</StartQuizButton>
        {values ? (
          <ConfirmDialog
            trigger={
              <Button type="button" variant="outline" size="lg">
                <Trash2 aria-hidden />
                Delete
              </Button>
            }
            title={`Delete ${values.label}?`}
            description="Students who chose this date keep it as their exam date, but it no longer appears as a window to choose."
            confirmLabel="Delete window"
            destructive
            onConfirm={async () => {
              const result = await deleteExamWindow(values.id);
              return result.error ? { ok: false, error: result.error } : { ok: true };
            }}
          />
        ) : null}
        {state.saved ? <span role="status" className="text-sm text-valid-strong">Saved</span> : null}
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-invalid-strong">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
