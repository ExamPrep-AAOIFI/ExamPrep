import { Award, ClipboardCheck, Lock } from "lucide-react";

import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { routes } from "@/lib/content/routes";
import { STANDARD_TEST_PASS_MARK, STANDARD_TEST_QUESTIONS } from "@/lib/learning/settings";
import { standardTestOpen } from "@/lib/learning/standard-test";

/*
 * "Standard test" on the standard page, after the lessons. Locked until
 * every lesson is passed; then Ready; Completed once passed (with the best
 * score). StandardTestSection reads the student's progress (inside
 * <Suspense>); StandardTestView without it is the static fallback.
 */

const RULES = `${STANDARD_TEST_QUESTIONS} questions from every lesson · ${Math.round(STANDARD_TEST_PASS_MARK * 100)}% to pass`;

export async function StandardTestSection({ slug, total }: { slug: string; total: number }) {
  const { progress, open } = await standardTestOpen(slug);
  // The standard test is part of the CPSS exam pathway.
  if (!progress.pathway) return null;
  return (
    <StandardTestView
      slug={slug}
      total={total}
      state={progress.completion ? "completed" : open ? "ready" : "locked"}
      bestScore={progress.completion?.bestScore}
    />
  );
}

export function StandardTestView({
  slug,
  total,
  state = "locked",
  bestScore,
}: {
  slug: string;
  total: number;
  state?: "locked" | "ready" | "completed";
  bestScore?: number;
}) {
  return (
    <PageSection id="standard-test" title="Standard test">
      <ListGroup>
        {state === "locked" ? (
          <ListRow
            icon={<Lock />}
            tone="muted"
            title="Standard test"
            details={`Pass all ${total} lesson quizzes to open it`}
          />
        ) : state === "ready" ? (
          <ListRow
            href={routes.standardTest(slug)}
            icon={<ClipboardCheck />}
            tone="primary"
            title="Take the standard test"
            details={RULES}
          />
        ) : (
          <ListRow
            href={routes.standardTest(slug)}
            icon={<Award />}
            tone="valid"
            title="Standard completed"
            details={`Best ${Math.round((bestScore ?? 0) * 100)}% · Retake any time`}
          />
        )}
      </ListGroup>
    </PageSection>
  );
}
