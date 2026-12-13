"use client";

import { Check } from "lucide-react";
import { useActionState } from "react";

import { saveExamSettings, type ExamSettingsState } from "@/app/admin/exam/actions";
import { Field } from "@/components/admin/admin-ui";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { Input } from "@/components/ui/input";
import { EXAM_LIMITS } from "@/lib/exam/settings";

export type ExamSettingsValues = {
  questionCount: number;
  durationMinutes: number | null;
  passMark: number | null;
  trueFalseShare: number;
};

/** The mock exam settings form; the server checks every value again. */
export function ExamSettingsForm({ values }: { values: ExamSettingsValues }) {
  const [state, action] = useActionState<ExamSettingsState, FormData>(saveExamSettings, {});
  const L = EXAM_LIMITS;
  return (
    <form action={action} className="surface grid gap-5 p-4 md:p-5">
      <Field id="question_count" label="Questions" hint={`${L.questionCount.min}–${L.questionCount.max}. A smaller bank gives a "mini mock".`}>
        <Input
          id="question_count"
          name="question_count"
          type="number"
          inputMode="numeric"
          required
          min={L.questionCount.min}
          max={L.questionCount.max}
          defaultValue={values.questionCount}
          aria-describedby="question_count-hint"
          className="h-11 max-w-40"
        />
      </Field>
      <Field id="duration_minutes" label="Time limit (minutes)" hint="Leave empty for no time limit.">
        <Input
          id="duration_minutes"
          name="duration_minutes"
          type="number"
          inputMode="numeric"
          min={L.durationMinutes.min}
          max={L.durationMinutes.max}
          defaultValue={values.durationMinutes ?? ""}
          aria-describedby="duration_minutes-hint"
          className="h-11 max-w-40"
        />
      </Field>
      <Field id="pass_mark" label="Pass mark (%)" hint="Leave empty to show no pass or fail.">
        <Input
          id="pass_mark"
          name="pass_mark"
          type="number"
          inputMode="numeric"
          min={L.passMark.min}
          max={L.passMark.max}
          defaultValue={values.passMark ?? ""}
          aria-describedby="pass_mark-hint"
          className="h-11 max-w-40"
        />
      </Field>
      <Field id="true_false_share" label="True/false share (%)" hint="Matched as closely as the banks allow.">
        <Input
          id="true_false_share"
          name="true_false_share"
          type="number"
          inputMode="numeric"
          required
          min={L.trueFalseShare.min}
          max={L.trueFalseShare.max}
          defaultValue={values.trueFalseShare}
          aria-describedby="true_false_share-hint"
          className="h-11 max-w-40"
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <StartQuizButton pendingLabel="Saving…">Save settings</StartQuizButton>
        {state.ok ? (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm text-valid-strong">
            <Check aria-hidden className="size-4" />
            Saved
          </span>
        ) : null}
      </div>
      {state.error ? (
        <p role="alert" className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
