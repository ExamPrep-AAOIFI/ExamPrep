import { notFound } from "next/navigation";

import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { MarkdownEditor, QuestionEditor, TermEditor } from "@/components/admin/editor/editors";
import type { QuestionFields, TermFields } from "@/lib/admin/content-files";
import { questionSections, splitKeyPoints, splitLesson } from "@/lib/admin/content-files";
import { loadSource, readTarget, targetPath } from "@/lib/admin/content-source";
import type { EditTarget } from "@/lib/admin/edit-types";
import { editorContext } from "@/lib/admin/editor-context";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllLessons, getAllTerms, getAnyStandard } from "@/lib/content/load";

/*
 * One editor page for any part (card, lesson details, key-points section,
 * term or question). Server-only: it reads the file (from GitHub's main
 * when the token is set), so question data reaches only this staff page.
 */
export async function EditorPage({
  target,
  report,
}: {
  target: EditTarget;
  report: string | string[] | undefined;
}) {
  const standard = getAnyStandard(target.standard);
  const repoPath = targetPath(target);
  if (!standard || !repoPath) notFound();
  const source = await loadSource(repoPath);
  if (!source) notFound();
  const initial = readTarget(target, source.text);
  if (initial == null) notFound();

  const context = await editorContext(target.standard, report);
  const common = {
    target,
    baseSha: source.sha,
    reports: context.reports,
    initialReportIds: context.initialReportIds,
    blocked: context.blocked,
  };

  let title: string;
  let back: { href: string; label: string };
  let editor: React.ReactNode;

  switch (target.kind) {
    case "card": {
      const card = splitLesson(source.text).cards.find((c) => c.key === target.key);
      title = card?.title || target.key;
      back = { href: adminRoutes.contentLesson(target.standard, target.lesson), label: `Lesson ${target.lesson}` };
      editor = (
        <MarkdownEditor {...common} cancelHref={back.href} initial={initial as string} mode="card" standardSlug={standard.slug} />
      );
      break;
    }
    case "details":
      title = "Lesson details";
      back = { href: adminRoutes.contentLesson(target.standard, target.lesson), label: `Lesson ${target.lesson}` };
      editor = (
        <MarkdownEditor {...common} cancelHref={back.href} initial={initial as string} mode="details" standardSlug={standard.slug} />
      );
      break;
    case "keyPoint": {
      const section = splitKeyPoints(source.text).sections[target.index];
      title = section?.title || `Key points ${target.index + 1}`;
      back = { href: adminRoutes.contentStandard(target.standard), label: standard.label };
      editor = (
        <MarkdownEditor
          {...common}
          cancelHref={back.href}
          initial={initial as string}
          mode="keyPoint"
          standardSlug={standard.slug}
          keyPointNumber={target.index + 1}
        />
      );
      break;
    }
    case "term": {
      const fields = initial as TermFields & { id: string };
      const term = getAllTerms(target.standard).find((t) => t.id === target.id);
      title = fields.term || target.id;
      back = { href: adminRoutes.contentTerms(target.standard), label: "Terms" };
      editor = (
        <TermEditor
          {...common}
          cancelHref={back.href}
          initial={fields}
          term={
            term ?? {
              id: target.id,
              term: fields.term,
              category: fields.category,
              meaning: fields.meaning,
              clauses: [],
              related: [],
              search: [],
            }
          }
          standardLabel={standard.label}
        />
      );
      break;
    }
    case "question": {
      title = target.id;
      const mock = target.lesson === 0;
      back = mock
        ? { href: adminRoutes.contentMock(target.standard), label: "Mock exam" }
        : { href: adminRoutes.contentLesson(target.standard, target.lesson), label: `Lesson ${target.lesson}` };
      let sections = questionSections(source.text);
      if (mock) {
        // A mock question re-reads a part of any lesson: offer every lesson file's parts.
        const lessonSections = await Promise.all(
          standard.lessonFiles.map(async (_, i) => {
            const file = await loadSource(`content/${standard.folder}/questions/lesson-${String(i + 1).padStart(2, "0")}.yaml`);
            return file ? questionSections(file.text) : [];
          }),
        );
        sections = [...new Set([...sections, ...lessonSections.flat()])];
      }
      editor = (
        <QuestionEditor
          {...common}
          cancelHref={back.href}
          initial={initial as QuestionFields}
          sections={sections}
          mockLessons={mock ? getAllLessons(target.standard).map((l) => l.title) : undefined}
        />
      );
      break;
    }
  }

  return (
    <>
      <AdminHeader back={back} title={title} description={`${standard.label} · ${repoPath.split("/").slice(2).join("/")}`} />
      {source.from === "local" ? (
        <div className="mt-4">
          <AdminNotice tone="info">
            Showing this build&apos;s copy of the file. With GITHUB_CONTENT_TOKEN set, the editor reads the latest
            version from GitHub.
          </AdminNotice>
        </div>
      ) : null}
      <div className="mt-6">{editor}</div>
    </>
  );
}
