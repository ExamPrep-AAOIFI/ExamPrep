import "server-only";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandards } from "@/lib/content/load";
import { inPathwayOrder, moduleOf } from "@/lib/content/pathway";
import { mockPapers } from "@/lib/exam/attempts";
import { getExamWindows, windowFor, type ExamWindow } from "@/lib/exam/windows";
import { getLearningOverview } from "@/lib/learning/overview";
import type { createClient } from "@/lib/supabase/server";

import { buildPlan, type PlanStandard, type StudyPlan } from "./build";

type Client = Awaited<ReturnType<typeof createClient>>;

const TOTAL_STANDARDS = 61;

export type PlanPage =
  | { kind: "no_goal" }
  | { kind: "no_date"; windows: ExamWindow[] }
  | { kind: "past"; examDate: string; windows: ExamWindow[] }
  | {
      kind: "plan";
      plan: StudyPlan;
      examDate: string;
      window: ExamWindow | null;
      /** The next window after this one (offered when far behind). */
      laterWindow: ExamWindow | null;
    };

/**
 * The student's CPSS plan, worked out afresh from their real progress (call
 * inside <Suspense>). Only published standards are planned; the rest are
 * counted as "being written".
 */
export async function getPlanPage(user: CurrentUser, db: Client, today: string): Promise<PlanPage> {
  if (user.goal !== "cpss") return { kind: "no_goal" };
  const windows = await getExamWindows(db, today);
  if (!user.examDate) return { kind: "no_date", windows };
  if (user.examDate <= today) return { kind: "past", examDate: user.examDate, windows };

  const overview = (await getLearningOverview(user)) ?? [];
  const bySlug = new Map(overview.map((o) => [o.slug, o]));
  const standards: PlanStandard[] = inPathwayOrder(getStandards()).map((s) => {
    const o = bySlug.get(s.slug);
    return {
      slug: s.slug,
      label: s.label,
      title: s.title,
      module: moduleOf(s.number)?.title ?? "",
      completed: o?.status === "completed",
      lessons: getLessons(s.slug).map((l, i) => ({
        position: i + 1,
        title: l.title,
        minutes: l.estimatedMinutes,
        passed: o?.lessons[i]?.status === "passed",
      })),
    };
  });

  const plan = buildPlan({
    today,
    examDate: user.examDate,
    dailyGoal: user.dailyGoalMinutes,
    restDay: user.restDay,
    standards,
    comingCount: TOTAL_STANDARDS - standards.length,
    readyPapers: mockPapers().filter((p) => p.questions > 0).map((p) => p.paper),
  });
  const window = windowFor(windows, user.examDate);
  const laterWindow = windows.find((w) => w.examDate > user.examDate!) ?? null;
  return { kind: "plan", plan, examDate: user.examDate, window, laterWindow };
}
