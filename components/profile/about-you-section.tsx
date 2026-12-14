"use client";

import { setLearnerRole, setRestDay, setStudyTime } from "@/app/profile/actions";
import { ChoiceList } from "@/components/welcome/choice-list";
import {
  LEARNER_ROLE_LABELS,
  STUDY_TIME_LABELS,
  STUDY_TIMES,
  type LearnerRole,
  type StudyTime,
} from "@/lib/auth/profile-types";
import { REST_DAY_LABELS, REST_DAYS } from "@/lib/plan/settings";

import { SaveStatusText, useSavedValue } from "./use-saved-value";

/** Profile → Goal: what brings you to StudyHub, when you study and your rest day. Saves at once. */
export function AboutYouSection({
  role,
  studyTime,
  restDay,
}: {
  role: LearnerRole | null;
  studyTime: StudyTime | null;
  restDay: number;
}) {
  const roleState = useSavedValue<LearnerRole | null>(role, (v) => (v ? setLearnerRole(v) : Promise.resolve(null)));
  const timeState = useSavedValue<StudyTime | null>(studyTime, setStudyTime);
  const restState = useSavedValue<string>(String(restDay), (v) => setRestDay(Number(v)));

  return (
    <div className="grid gap-8">
      <section aria-labelledby="about-role">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="about-role" className="text-lg font-semibold">
            What brings you to StudyHub?
          </h2>
          <SaveStatusText status={roleState.status} className="text-sm text-muted-foreground" />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">It shapes your path and the examples you see first.</p>
        <div className="mt-3">
          <ChoiceList
            label="What brings you to StudyHub?"
            value={roleState.value}
            onChange={(v) => roleState.change(v)}
            options={(Object.keys(LEARNER_ROLE_LABELS) as LearnerRole[]).map((r) => ({
              value: r,
              label: LEARNER_ROLE_LABELS[r].label,
              description: LEARNER_ROLE_LABELS[r].description,
            }))}
          />
        </div>
        {roleState.error ? <p role="alert" className="mt-2 text-sm text-invalid-strong">{roleState.error}</p> : null}
      </section>

      <section aria-labelledby="about-time">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="about-time" className="text-lg font-semibold">
            When do you study?
          </h2>
          <SaveStatusText status={timeState.status} className="text-sm text-muted-foreground" />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Reminders follow this time.</p>
        <div className="mt-3">
          <ChoiceList
            label="When do you study?"
            value={timeState.value}
            onChange={(v) => timeState.change(v)}
            options={STUDY_TIMES.map((s) => ({ value: s, label: STUDY_TIME_LABELS[s] }))}
          />
        </div>
        {timeState.error ? <p role="alert" className="mt-2 text-sm text-invalid-strong">{timeState.error}</p> : null}
      </section>

      <section aria-labelledby="about-rest">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="about-rest" className="text-lg font-semibold">
            Your rest day
          </h2>
          <SaveStatusText status={restState.status} className="text-sm text-muted-foreground" />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Your study plan gives you five study days, one review day and one day off each week.
        </p>
        <div className="mt-3">
          <ChoiceList
            label="Your rest day"
            value={restState.value}
            onChange={(v) => restState.change(v)}
            options={REST_DAYS.map((d) => ({ value: String(d), label: REST_DAY_LABELS[d] }))}
          />
        </div>
        {restState.error ? <p role="alert" className="mt-2 text-sm text-invalid-strong">{restState.error}</p> : null}
      </section>
    </div>
  );
}
