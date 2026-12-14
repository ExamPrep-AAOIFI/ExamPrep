import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/study/back-link";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { shortDate } from "@/lib/plan/labels";
import { getRecap } from "@/lib/recap/data";

export const metadata: Metadata = { title: "Your week" };

/** The weekly recap: last week at a glance, and what's next. Linked from the Monday notification. */
export default function RecapPage() {
  return (
    <PageShell width="narrow">
      <BackLink href="/">Home</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">Your week</h1>
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Recap />
      </Suspense>
    </PageShell>
  );
}

function Tile({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-4">
      <span className="block font-serif text-[1.75rem] leading-none font-semibold text-heading tabular-nums">{value}</span>
      <span className="mt-2 block text-sm leading-tight font-medium text-muted-foreground">{label}</span>
    </div>
  );
}

async function Recap() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const r = await getRecap(user);
  const line =
    r.studiedDays === 0
      ? "A quiet week. That's fine: a few minutes today is a fresh start."
      : r.studiedDays >= 5
        ? "A strong, steady week. Keep it going."
        : "Every day you study adds up. Here's your week.";
  return (
    <>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        {shortDate(r.from)} – {shortDate(r.to)} · {line}
      </p>
      <div className="surface mt-6 grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 md:p-5">
        <Tile value={r.studiedDays} label={r.studiedDays === 1 ? "day studied" : "days studied"} />
        <Tile value={r.minutes} label="minutes" />
        <Tile value={r.quizzes} label={r.quizzes === 1 ? "quiz taken" : "quizzes taken"} />
        <Tile value={r.mistakesMastered} label={r.mistakesMastered === 1 ? "mistake mastered" : "mistakes mastered"} />
      </div>

      {r.lessonsPassed.length > 0 ? (
        <PageSection id="passed" title="Lessons passed">
          <ListGroup>
            {r.lessonsPassed.map((l) => (
              <ListRow key={l.href} href={l.href} icon={<CheckCircle2 />} tone="valid" title={l.label} details="Passed last week" />
            ))}
          </ListGroup>
        </PageSection>
      ) : null}

      {r.next.length > 0 ? (
        <PageSection id="next" title="What's next">
          <ListGroup>
            {r.next.map((n) => (
              <ListRow key={n.href} href={n.href} icon={<ArrowRight />} tone="primary" title={n.title} details={n.details} />
            ))}
          </ListGroup>
        </PageSection>
      ) : null}
    </>
  );
}
