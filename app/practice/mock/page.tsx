import { ClipboardCheck, History } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { MockPaperPicker } from "@/components/practice/mock-paper-picker";
import { StartMockForm } from "@/components/practice/start-mock-form";
import { BackLink } from "@/components/study/back-link";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { isPastDeadline, listMockAttempts, mockCoverage, mockPapers } from "@/lib/exam/attempts";
import { readExamSettings } from "@/lib/exam/config";
import { MOCK_HISTORY_LIMIT } from "@/lib/exam/settings";
import { practiceRoutes } from "@/lib/practice/routes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mock exam" };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function MockExamPage() {
  return (
    <PageShell width="narrow">
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">Mock exam</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        Ten fixed papers, Mock 1 to Mock 10, plus a mixed mock with new questions each time. Take any of them as often as
        you like; each is graded only at the end.
      </p>
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <MockStart />
      </Suspense>
    </PageShell>
  );
}

async function MockStart() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  let settings, history;
  try {
    [{ settings }, history] = await Promise.all([
      readExamSettings(supabase),
      listMockAttempts(supabase, user.id, MOCK_HISTORY_LIMIT),
    ]);
  } catch (error) {
    console.error("[mock] start page failed", { error });
    return <Notice className="mt-6" tone="warning" title="The mock exam could not be loaded">Please try again in a moment.</Notice>;
  }
  const coverage = mockCoverage();
  const available = coverage.reduce((a, s) => a + s.questions, 0);
  if (available === 0) {
    return (
      <Notice className="mt-6" title="No mock exam questions yet">
        Mock exam questions are being written. Practise with the lesson quizzes for now.
      </Notice>
    );
  }
  const open = history.find((a) => !a.submitted_at && !isPastDeadline(a));
  const done = history.filter((a) => a.submitted_at);
  const papers = mockPapers().map((p) => {
    const scores = done.filter((a) => a.paper === p.paper).map((a) => Math.round(Number(a.score ?? 0) * 100));
    return { ...p, best: scores.length ? Math.max(...scores) : null };
  });
  const largest = Math.max(available, ...papers.map((p) => p.questions));
  const mini = largest < settings.questionCount;

  return (
    <>
      <section aria-labelledby="mock-heading" className="surface mt-6 p-4 md:p-5">
        <div className="flex items-start gap-3">
          <IconTile tone="primary" size="lg">
            <ClipboardCheck />
          </IconTile>
          <div className="min-w-0">
            <h2 id="mock-heading" className="text-xl font-semibold">
              {open ? "Your mock exam is waiting" : "Choose a mock exam"}
            </h2>
            <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
              Up to {plural(settings.questionCount, "question")} ·{" "}
              {settings.durationMinutes ? `${settings.durationMinutes} minutes` : "No time limit"}
              {settings.passMark ? ` · Pass mark ${settings.passMark}%` : ""}
            </p>
          </div>
        </div>
        {mini ? (
          <p className="mt-4 rounded-lg border-l-4 border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed">
            <span className="font-semibold text-gold-strong">Mini mocks for now. </span>
            The papers are still being written, so each one has fewer than the {settings.questionCount} questions of the
            real exam. They grow as each standard is published.
          </p>
        ) : null}
        <ul className="mt-4 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-foreground/90">
          <li>One question at a time. Flag any you want to come back to.</li>
          <li>Your answers are saved as you go; you see what was right only at the end.</li>
          {settings.durationMinutes ? (
            <li>When the time is up, the exam is submitted with the answers you saved.</li>
          ) : null}
          <li>Mock exams count towards your daily minutes and streak, never your lesson progress.</li>
        </ul>
        <div className="mt-5">
          {open ? (
            <StartMockForm label={open.paper ? `Continue Mock ${open.paper}` : "Continue the mock exam"} />
          ) : (
            <MockPaperPicker papers={papers} mixedQuestions={available} />
          )}
        </div>
      </section>

      <PageSection id="standards" title="Standards included">
        <ListGroup>
          {coverage.map((s) => (
            <ListRow
              key={s.slug}
              href={`/standards/${s.slug}`}
              icon={<span className="text-xs font-bold">{s.label.replace(/^SS\s*/, "")}</span>}
              tone="soft"
              title={s.title}
              details={`${s.label} · ${plural(s.questions, "mock question")}`}
            />
          ))}
        </ListGroup>
        <p className="mt-3 px-1 text-sm text-muted-foreground">
          A mixed mock spreads its questions evenly across these standards, with at least one from each.
        </p>
      </PageSection>

      <PageSection id="history" title="Your mock exams">
        {done.length > 0 ? (
          <ListGroup>
            {done.map((a) => {
              const percent = Math.round(Number(a.score ?? 0) * 100);
              const when = new Date(a.started_at).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: user.timeZone ?? "UTC",
              });
              return (
                <ListRow
                  key={a.id}
                  href={practiceRoutes.mockResults(a.id)}
                  icon={<History />}
                  tone={a.passed === false ? "muted" : a.passed ? "valid" : "soft"}
                  title={`${percent}% · ${a.correct} of ${a.total}`}
                  details={[
                    a.paper ? `Mock ${a.paper}` : "Mixed",
                    when,
                    a.mini ? "Mini" : null,
                    a.passed === null ? null : a.passed ? "Passed" : "Not passed",
                    a.auto_submitted ? "Timed out" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              );
            })}
          </ListGroup>
        ) : (
          <p className="px-1 text-[0.9375rem] text-muted-foreground">Your finished mock exams will be listed here.</p>
        )}
      </PageSection>
    </>
  );
}
