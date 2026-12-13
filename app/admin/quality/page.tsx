import { CircleHelp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, Pill } from "@/components/admin/admin-ui";
import { PracticeToggle } from "@/components/admin/practice-toggle";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getMockQuality, getQuality, type QuestionQuality } from "@/lib/admin/insights";
import { adminRoutes } from "@/lib/admin/routes";
import { QUALITY_EASY_ABOVE, QUALITY_HARD_BELOW, QUALITY_MIN_ANSWERS } from "@/lib/admin/settings";
import { getAllStandards } from "@/lib/content/load";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Question quality" };

export default function QualityPage({ searchParams }: PageProps<"/admin/quality">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Quality searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 100)}%`);
const ORDER = { check: 0, easy: 1 } as const;

function FlagPill({ q }: { q: QuestionQuality }) {
  if (q.flag === "check") return <Pill tone="warning">Check this question</Pill>;
  if (q.flag === "easy") return <Pill tone="info">Very easy</Pill>;
  return null;
}

async function Quality({ searchParams }: Pick<PageProps<"/admin/quality">, "searchParams">) {
  await requireStaff();
  const standards = getAllStandards();
  const query = await searchParams;
  const standard = standards.find((s) => s.slug === query.standard) ?? standards[0];
  const practice = query.practice === "1";
  const link = (slug: string, include = practice) =>
    adminRoutes.quality({ standard: slug, practice: include ? "1" : undefined });

  const header = (
    <AdminHeader
      back={{ href: adminRoutes.home, label: "Admin" }}
      title="Question quality"
      description={`From submitted lesson quizzes${practice ? ", practice quizzes and daily reviews" : ""}. Flags need at least ${QUALITY_MIN_ANSWERS} answers: under ${Math.round(QUALITY_HARD_BELOW * 100)}% correct may mean a mistake in the question; over ${Math.round(QUALITY_EASY_ABOVE * 100)}% is very easy.`}
    />
  );
  if (!standard || !getSupabaseEnv()) {
    return (
      <>
        {header}
        <div className="mt-6">
          <AdminNotice>{standard ? "Supabase is not set up." : "There are no standards yet."}</AdminNotice>
        </div>
      </>
    );
  }
  const db = await createClient();
  const [lessons, mock] = await Promise.all([getQuality(db, standard.slug, practice), getMockQuality(db, standard.slug)]);
  // Lesson 0: a mock exam question (questions/mock.yaml).
  const flagged = [
    ...(lessons ?? []).flatMap((l) => l.questions.filter((q) => q.flag === "check").map((q) => ({ q, lesson: l.lesson }))),
    ...(mock ?? []).filter((q) => q.flag === "check").map((q) => ({ q, lesson: 0 })),
  ];

  return (
    <>
      {header}
      {standards.length > 1 ? (
        <nav aria-label="Standard" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {standards.map((s) => (
              <li key={s.slug}>
                <Link
                  href={link(s.slug)}
                  aria-current={s.slug === standard.slug ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium",
                    s.slug === standard.slug
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:border-primary/40",
                  )}
                >
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <PracticeToggle on={practice} href={(include) => link(standard.slug, include)} />

      {!lessons ? (
        <div className="mt-6">
          <AdminNotice>
            Could not load the numbers. Run the migration 20261219000000_insights.sql in the Supabase SQL Editor.
          </AdminNotice>
        </div>
      ) : (
        <>
          <PageSection id="lessons" title={`${standard.label} lessons`}>
            <ListGroup>
              {lessons.map((l) => (
                <ListRow
                  key={l.lesson}
                  href={`#lesson-${l.lesson}`}
                  icon={l.lesson}
                  title={l.title}
                  details={
                    l.attempts
                      ? `${l.attempts} quiz${l.attempts === 1 ? "" : "zes"} · ${pct(l.passRate)} passed · ${pct(l.averageScore)} average`
                      : "No quizzes yet"
                  }
                />
              ))}
            </ListGroup>
          </PageSection>

          <PageSection id="flagged" title="Check these questions">
            {flagged.length ? (
              <ListGroup>
                {flagged.map(({ q, lesson }) => (
                  <QuestionRow
                    key={`${lesson}:${q.id}`}
                    q={q}
                    mock={lesson === 0}
                    href={adminRoutes.editQuestion(standard.slug, lesson, q.id)}
                  />
                ))}
              </ListGroup>
            ) : (
              <p className="text-muted-foreground">No question is flagged.</p>
            )}
          </PageSection>

          {lessons.map((l) => (
            <PageSection key={l.lesson} id={`lesson-${l.lesson}`} title={`Lesson ${l.lesson}: ${l.title}`}>
              {l.questions.length ? (
                <ListGroup>
                  {[...l.questions]
                    .sort((a, b) => (a.flag ? ORDER[a.flag] : 2) - (b.flag ? ORDER[b.flag] : 2))
                    .map((q) => (
                      <QuestionRow key={q.id} q={q} href={adminRoutes.editQuestion(standard.slug, l.lesson, q.id)} />
                    ))}
                </ListGroup>
              ) : (
                <p className="text-muted-foreground">No questions yet.</p>
              )}
            </PageSection>
          ))}

          {mock && mock.length > 0 ? (
            <PageSection id="mock" title="Mock exam questions">
              <p className="mb-3 px-1 text-sm text-muted-foreground">
                From submitted mock exams (never with practice); an unanswered question counts as wrong.
              </p>
              <ListGroup>
                {[...mock]
                  .sort((a, b) => (a.flag ? ORDER[a.flag] : 2) - (b.flag ? ORDER[b.flag] : 2))
                  .map((q) => (
                    <QuestionRow key={q.id} q={q} mock href={adminRoutes.editQuestion(standard.slug, 0, q.id)} />
                  ))}
              </ListGroup>
            </PageSection>
          ) : null}
          {mock === null ? (
            <div className="mt-6">
              <AdminNotice>Mock exam numbers need the migration 20261223000000_mock_exams.sql.</AdminNotice>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

function QuestionRow({ q, href, mock = false }: { q: QuestionQuality; href: string; mock?: boolean }) {
  return (
    <ListRow
      href={href}
      icon={<CircleHelp />}
      tone={q.flag === "check" ? "gold" : "muted"}
      title={<span className="line-clamp-2">{q.prompt}</span>}
      details={`${pct(q.rate)} correct · ${q.answered} answer${q.answered === 1 ? "" : "s"} · ${q.id}`}
      body={
        q.flag || q.topWrong || mock ? (
          <span className="flex flex-col items-start gap-1.5">
            {mock || q.flag ? (
              <span className="flex flex-wrap gap-1.5">
                {mock ? <Pill tone="muted">mock</Pill> : null}
                <FlagPill q={q} />
              </span>
            ) : null}
            {q.topWrong ? (
              <span className="text-sm text-muted-foreground">
                Most chosen wrong answer: <span className="text-foreground">{q.topWrong.label}</span> ({q.topWrong.times})
              </span>
            ) : null}
          </span>
        ) : undefined
      }
    />
  );
}
