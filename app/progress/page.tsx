import { BookOpen, Dumbbell, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LessonStatusBadge } from "@/components/learning/lesson-status-badge";
import { Notice } from "@/components/learning/notice";
import { ExamCountdown } from "@/components/profile/exam-countdown";
import { StreakCard } from "@/components/progress/streak-card";
import { WeekChart } from "@/components/progress/week-chart";
import { ClauseChips } from "@/components/study/clause-chip";
import { Button } from "@/components/ui/button";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { Progress } from "@/components/ui/progress";
import { getCurrentUser } from "@/lib/auth/profile";
import { routes } from "@/lib/content/routes";
import { getProgress, type LessonLine } from "@/lib/progress/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Progress" };

const pct = (v: number) => `${Math.round(v * 100)}%`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export default function ProgressPage() {
  return (
    <PageShell width="narrow">
      <h1 className="text-[2.5rem] leading-[1.05] font-normal tracking-tight text-heading md:text-[3rem]">Progress</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">Your lessons, study time, streak and what to practise next.</p>
      <Suspense fallback={<p className="mt-10 text-muted-foreground" role="status">Loading…</p>}>
        <ProgressBody />
      </Suspense>
    </PageShell>
  );
}

async function ProgressBody() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  let data;
  try {
    data = await getProgress(await createClient(), user);
  } catch (error) {
    console.error("[progress] load failed", { error });
    return <Notice className="mt-10" tone="warning" title="Progress could not be loaded">Please try again in a moment.</Notice>;
  }
  const share = data.total ? data.passed / data.total : 0;
  const byStandard = Map.groupBy(data.lessons, (l) => l.standard);

  return (
    <>
      <PageSection id="summary" title="Summary">
        <div className="surface p-4 md:p-5">
          <div className="flex items-center gap-3">
            <IconTile tone="primary" size="lg">
              <BookOpen />
            </IconTile>
            <div className="min-w-0">
              <p className="font-serif text-2xl leading-tight font-semibold text-heading tabular-nums">
                {data.passed} <span className="font-sans text-base font-normal text-muted-foreground">of {plural(data.total, "lesson")} passed</span>
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">{pct(share)} of the course</p>
            </div>
          </div>
          <Progress value={share * 100} className="mt-4" aria-label={`${data.passed} of ${data.total} lessons passed`} />
        </div>
        {user.goal === "cpss" ? (
          user.examDate ? (
            <ExamCountdown className="mt-3" examDate={user.examDate} today={data.today} />
          ) : (
            <ListGroup className="mt-3">
              <ListRow href="/profile/goal" icon={<Target />} tone="gold" title="Add your exam date" details="See a countdown to your CPSS exam" />
            </ListGroup>
          )
        ) : null}
      </PageSection>

      <PageSection id="week" title="This week">
        <WeekChart week={data.week} goal={user.dailyGoalMinutes} />
      </PageSection>

      <PageSection id="streak" title="Streak">
        <StreakCard streak={data.streak} calendar={data.calendar} />
      </PageSection>

      <PageSection id="lessons" title="Lessons">
        <div className="grid gap-4">
          {[...byStandard.entries()].map(([slug, lessons]) => (
            <div key={slug} className="min-w-0">
              {byStandard.size > 1 ? <p className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{lessons[0].standardLabel}</p> : null}
              <ListGroup>
                {lessons.map((l) => (
                  <LessonRow key={l.position} line={l} />
                ))}
              </ListGroup>
            </div>
          ))}
        </div>
      </PageSection>

      <PageSection id="weak" title="Weak areas">
        {data.weak.length === 0 ? (
          <p className="surface p-4 text-[0.9375rem] text-muted-foreground md:p-5">
            Nothing stands out yet. As you answer quiz and review questions, the parts you get wrong most often show up here.
          </p>
        ) : (
          <ul className="grid gap-3">
            {data.weak.map((w) => (
              <li key={`${w.standard}:${w.lesson}:${w.section}`} className="surface p-4 md:p-5">
                <p className="text-sm text-muted-foreground">
                  {w.standardLabel} · Lesson {w.lesson}
                </p>
                <p className="mt-0.5 font-medium text-heading">{w.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-semibold text-invalid-strong tabular-nums">
                    {w.wrong} of {w.answered} wrong
                  </span>
                  <ClauseChips clauses={w.clauses} />
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button asChild variant="outline">
                    <Link href={w.rereadHref} className="min-h-11">
                      <BookOpen aria-hidden />
                      Re-read
                    </Link>
                  </Button>
                  {w.practiseHref ? (
                    <Button asChild>
                      <Link href={w.practiseHref} className="min-h-11">
                        <Dumbbell aria-hidden />
                        Practise this
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild variant="secondary">
                      <Link href={routes.quiz(w.standard, w.lesson)} className="min-h-11">
                        <Dumbbell aria-hidden />
                        Retake the quiz
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </PageSection>
    </>
  );
}

function LessonRow({ line }: { line: LessonLine }) {
  const details =
    line.attempts > 0
      ? `Best ${line.bestScore == null ? "–" : pct(line.bestScore)} · ${plural(line.attempts, "attempt")}`
      : line.status === "locked"
        ? "Pass the lesson before to unlock"
        : "No quiz yet";
  return (
    <ListRow
      href={routes.lesson(line.standard, line.position)}
      icon={<span>{line.position}</span>}
      tone={line.status === "passed" ? "valid" : line.status === "locked" ? "muted" : "soft"}
      title={line.title}
      details={details}
      trailing={<LessonStatusBadge status={line.status} />}
    />
  );
}
