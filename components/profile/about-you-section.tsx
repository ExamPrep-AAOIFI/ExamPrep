"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveAboutYou } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { ChoiceList } from "@/components/welcome/choice-list";
import {
  LEARNER_ROLE_LABELS,
  STUDY_TIME_LABELS,
  STUDY_TIMES,
  type LearnerRole,
  type StudyTime,
} from "@/lib/auth/profile-types";
import { REST_DAY_LABELS, REST_DAYS } from "@/lib/plan/settings";

/**
 * Profile → Goal: what brings you to StudyHub, when you study and your rest
 * day. Nothing saves until "Save my study plan".
 */
export function AboutYouSection({
  role,
  studyTime,
  restDay,
}: {
  role: LearnerRole | null;
  studyTime: StudyTime | null;
  restDay: number;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState({ role, studyTime, restDay });
  const [draft, setDraft] = useState({ role, studyTime, restDay });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const changed = draft.role !== saved.role || draft.studyTime !== saved.studyTime || draft.restDay !== saved.restDay;

  const update = (patch: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDone(false);
  };

  function save() {
    setError(null);
    start(async () => {
      const problem = await saveAboutYou(draft.role, draft.studyTime, draft.restDay);
      if (problem) {
        setError(problem);
        return;
      }
      setSaved(draft);
      setDone(true);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-8">
      <section aria-labelledby="about-role">
        <h2 id="about-role" className="text-lg font-semibold">
          What brings you to StudyHub?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">It shapes the examples we show first. The lessons stay the same.</p>
        <div className="mt-3">
          <ChoiceList
            label="What brings you to StudyHub?"
            value={draft.role}
            onChange={(v) => update({ role: v as LearnerRole })}
            options={(Object.keys(LEARNER_ROLE_LABELS) as LearnerRole[]).map((r) => ({
              value: r,
              label: LEARNER_ROLE_LABELS[r].label,
              description: LEARNER_ROLE_LABELS[r].description,
            }))}
          />
        </div>
      </section>

      <section aria-labelledby="about-time">
        <h2 id="about-time" className="text-lg font-semibold">
          When do you study?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Study reminders arrive at this time, if you turn them on.</p>
        <div className="mt-3">
          <ChoiceList
            label="When do you study?"
            value={draft.studyTime}
            onChange={(v) => update({ studyTime: v as StudyTime })}
            options={STUDY_TIMES.map((s) => ({ value: s, label: STUDY_TIME_LABELS[s] }))}
          />
        </div>
      </section>

      <section aria-labelledby="about-rest">
        <h2 id="about-rest" className="text-lg font-semibold">
          Your rest day
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your study plan gives you five study days, one review day and one day off each week.
        </p>
        <div className="mt-3">
          <ChoiceList
            label="Your rest day"
            value={String(draft.restDay)}
            onChange={(v) => update({ restDay: Number(v) })}
            options={REST_DAYS.map((d) => ({ value: String(d), label: REST_DAY_LABELS[d] }))}
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={save} disabled={pending || !changed}>
          {pending ? "Saving…" : "Save my study plan"}
        </Button>
        {done && !changed ? (
          <span role="status" className="flex items-center gap-1 text-sm text-valid-strong">
            <Check aria-hidden className="size-4" />
            Saved
          </span>
        ) : changed ? (
          <span className="text-sm text-muted-foreground">Not saved yet</span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-invalid-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
