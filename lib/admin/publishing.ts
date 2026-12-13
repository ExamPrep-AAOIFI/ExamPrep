import "server-only";

import {
  getAllLessons,
  getAllStandards,
  getAnyKeyPoints,
  getAnyStandard,
  getAllTerms,
  getTermsStatus,
  isVisibleToStudents,
} from "@/lib/content/load";
import type { ContentStatus } from "@/lib/content/types";

import { adminRoutes } from "./routes";

/*
 * What can be published: each standard, each lesson, the key points and
 * the terms, with their status in this build (what students see now).
 * A status change is a pull request that edits the file's `status:` line
 * (see app/admin/publish/actions.ts).
 */

export type PublishItem = {
  kind: "standard" | "lesson" | "keyPoints" | "terms";
  standard: string;
  lesson?: number;
  path: string;
  label: string;
  details: string;
  status: ContentStatus;
  /** Whether students can open it now. */
  visible: boolean;
  /** Why it is hidden although published (an earlier lesson or the standard isn't). */
  hiddenBecause?: string;
  previewHref: string;
};

export const STATUS_LABELS: Record<ContentStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "In review",
  published: "Published",
};

export type PublishGroup = { standard: string; label: string; title: string; items: PublishItem[] };

export function publishGroups(): PublishGroup[] {
  return getAllStandards().map((s) => {
    const dir = `content/${s.folder}`;
    const standardVisible = isVisibleToStudents(s.status);
    const hiddenStandard = standardVisible ? undefined : `${s.label} isn't published`;
    const items: PublishItem[] = [
      {
        kind: "standard",
        standard: s.slug,
        path: `${dir}/standard.yaml`,
        label: `${s.label}: ${s.title}`,
        details: "The whole standard",
        status: s.status,
        visible: standardVisible,
        previewHref: adminRoutes.preview(s.slug),
      },
    ];
    let earlierHidden: string | undefined;
    getAllLessons(s.slug).forEach((lesson, i) => {
      const n = i + 1;
      const published = isVisibleToStudents(lesson.status);
      const hiddenBecause = hiddenStandard ?? (published ? earlierHidden : undefined);
      items.push({
        kind: "lesson",
        standard: s.slug,
        lesson: n,
        path: `${dir}/${s.lessonFiles[i]}`,
        label: `Lesson ${n}: ${lesson.title}`,
        details: s.lessonFiles[i],
        status: lesson.status,
        visible: published && !hiddenBecause,
        hiddenBecause,
        previewHref: adminRoutes.previewLesson(s.slug, n),
      });
      if (!published && !earlierHidden) earlierHidden = `Lesson ${n} isn't published (lessons are published in order)`;
    });
    const keyPoints = s.keyPointsFile ? getAnyKeyPoints(s.slug) : undefined;
    if (s.keyPointsFile && keyPoints) {
      const published = isVisibleToStudents(keyPoints.status);
      items.push({
        kind: "keyPoints",
        standard: s.slug,
        path: `${dir}/${s.keyPointsFile}`,
        label: "Key points",
        details: `${keyPoints.sections.length} sections`,
        status: keyPoints.status,
        visible: published && standardVisible,
        hiddenBecause: published ? hiddenStandard : undefined,
        previewHref: adminRoutes.previewKeyPoints(s.slug),
      });
    }
    if (s.termsFile) {
      const status = getTermsStatus(s.slug);
      const published = isVisibleToStudents(status);
      items.push({
        kind: "terms",
        standard: s.slug,
        path: `${dir}/${s.termsFile}`,
        label: "Terms",
        details: `${getAllTerms(s.slug).length} terms`,
        status,
        visible: published && standardVisible,
        hiddenBecause: published ? hiddenStandard : undefined,
        previewHref: adminRoutes.previewTerms(s.slug),
      });
    }
    return { standard: s.slug, label: s.label, title: s.title, items };
  });
}

/** The item for a repository path (the only paths a status change may touch). */
export function findPublishItem(path: string): PublishItem | undefined {
  return publishGroups()
    .flatMap((g) => g.items)
    .find((item) => item.path === path);
}

/** "SS 1" for a slug, also for unpublished standards. */
export function anyStandardLabel(slug: string): string {
  return getAnyStandard(slug)?.label ?? slug;
}
