import { CircleHelp, FileText, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { parse as parseYaml } from "yaml";

import { AdminHeader } from "@/components/admin/admin-ui";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { splitLesson } from "@/lib/admin/content-files";
import { loadSource, targetPath } from "@/lib/admin/content-source";
import { adminRoutes } from "@/lib/admin/routes";
import { getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../../../loading-text";

export const metadata: Metadata = { title: "Edit lesson" };

type Props = PageProps<"/admin/content/[standard]/lessons/[lesson]">;

export default function ContentLessonPage({ params }: Props) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <LessonContent params={params} />
      </Suspense>
    </PageShell>
  );
}

const CARD_LABELS: Record<string, string> = {
  overview: "Overview",
  case: "Case study",
  content: "Section",
  checkpoint: "Checkpoint",
  summary: "Summary",
};

type QuestionRow = { id: string; type: string; prompt: string };

/*
 * A lesson's parts from the current file (GitHub main when the token is
 * set): the details, each card, and the quiz questions. Questions are read
 * here on the server, for staff only.
 */
async function LessonContent({ params }: Pick<Props, "params">) {
  await requireStaff();
  const { standard: slug, lesson } = await params;
  const position = Number(lesson);
  const standard = getAnyStandard(slug);
  const lessonPath = standard ? targetPath({ kind: "details", standard: slug, lesson: position }) : null;
  if (!standard || !lessonPath) notFound();
  const questionsPath = targetPath({ kind: "question", standard: slug, lesson: position, id: "x" });
  const [file, pool] = await Promise.all([
    loadSource(lessonPath),
    questionsPath ? loadSource(questionsPath) : Promise.resolve(null),
  ]);
  if (!file) notFound();
  const parts = splitLesson(file.text);
  const title = /^title:\s*"?(.+?)"?\s*$/m.exec(parts.frontMatter)?.[1] ?? `Lesson ${position}`;
  let questions: QuestionRow[] = [];
  try {
    const data = pool ? (parseYaml(pool.text) as { questions?: QuestionRow[] }) : null;
    questions = (data?.questions ?? []).filter((q) => q && typeof q.id === "string");
  } catch {
    questions = [];
  }

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.contentStandard(slug), label: standard.label }}
        title={title}
        description={`${standard.label} · Lesson ${position} · ${parts.cards.length} cards · ${questions.length} questions`}
      />
      <PageSection id="lesson" title="Lesson">
        <ListGroup>
          <ListRow
            href={adminRoutes.editDetails(slug, position)}
            icon={<Settings2 />}
            title="Lesson details"
            details="Title, clauses covered, objectives, status"
          />
        </ListGroup>
      </PageSection>
      <PageSection id="cards" title="Cards">
        <ListGroup>
          {parts.cards.map((card, i) => (
            <ListRow
              key={card.key}
              href={adminRoutes.editCard(slug, position, card.key)}
              icon={i + 1}
              title={card.title || card.key}
              details={`${CARD_LABELS[card.type] ?? card.type} · #${card.key}`}
            />
          ))}
        </ListGroup>
      </PageSection>
      <PageSection id="questions" title="Quiz questions">
        {questions.length ? (
          <ListGroup>
            {questions.map((q) => (
              <ListRow
                key={q.id}
                href={adminRoutes.editQuestion(slug, position, q.id)}
                icon={q.type === "true_false" ? <CircleHelp /> : <FileText />}
                tone="muted"
                title={<span className="line-clamp-2">{String(q.prompt ?? "")}</span>}
                details={`${q.id} · ${q.type.replace("_", " ")}`}
              />
            ))}
          </ListGroup>
        ) : (
          <p className="text-muted-foreground">No question pool for this lesson yet.</p>
        )}
      </PageSection>
    </>
  );
}
