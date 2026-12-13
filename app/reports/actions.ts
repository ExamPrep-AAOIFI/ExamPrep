"use server";

import { getCurrentUser } from "@/lib/auth/profile";
import { getKeyPoints, getLesson, getStandard, getTerms } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { getMockQuestions, getQuestions } from "@/lib/learning/questions";
import { practiceRoutes } from "@/lib/practice/routes";
import {
  REPORT_MESSAGE_MAX,
  REPORT_MESSAGE_MIN,
  REPORT_TYPES,
  REPORTS_PER_DAY,
  type ReportLocation,
  type ReportType,
} from "@/lib/reports";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type ReportResult =
  | { ok: true }
  | { ok: false; error: string; needsLogin?: boolean };

type Row = {
  standard: string;
  lesson: number | null;
  card_key: string | null;
  card_title: string | null;
  term_id: string | null;
  question_id: string | null;
  key_point: string | null;
  location_label: string;
  page_path: string;
};

/**
 * Checks the location against our content and builds the row's location
 * fields (the label shown in "My reports" and in notifications).
 */
function locate(loc: ReportLocation): Row | null {
  const standard = typeof loc?.standard === "string" ? getStandard(loc.standard) : undefined;
  if (!standard) return null;
  const base = {
    standard: standard.slug,
    lesson: null,
    card_key: null,
    card_title: null,
    term_id: null,
    question_id: null,
    key_point: null,
  };

  switch (loc.kind) {
    case "card": {
      const found = Number.isInteger(loc.lesson) ? getLesson(standard.slug, loc.lesson) : undefined;
      const key = String(loc.cardKey ?? "").slice(0, 120);
      if (!found || !/^[\w-]{1,120}$/.test(key)) return null;
      return {
        ...base,
        lesson: loc.lesson,
        card_key: key,
        card_title: String(loc.cardTitle ?? "").slice(0, 200) || null,
        location_label: `${standard.label}, Lesson ${loc.lesson}`,
        page_path: `${routes.lesson(standard.slug, loc.lesson)}#${key}`,
      };
    }
    case "keyPoint": {
      const section = getKeyPoints(standard.slug)?.sections.find((s) => s.title === loc.keyPoint);
      if (!section) return null;
      return {
        ...base,
        key_point: section.title.slice(0, 200),
        location_label: `${standard.label}, Key points`,
        page_path: routes.keyPoints(standard.slug),
      };
    }
    case "term": {
      const term = getTerms(standard.slug).find((t) => t.id === loc.termId);
      if (!term) return null;
      return {
        ...base,
        term_id: term.id,
        location_label: `${standard.label}, term “${term.term}”`.slice(0, 300),
        page_path: routes.terms(standard.slug),
      };
    }
    case "question": {
      if (loc.lesson === 0) {
        // A mock exam question (lesson 0): stored without a lesson.
        const mock = getMockQuestions(standard.slug).find((q) => q.id === loc.questionId);
        if (!mock) return null;
        return {
          ...base,
          question_id: mock.id,
          location_label: `${standard.label} mock exam`,
          page_path: practiceRoutes.mock,
        };
      }
      if (!Number.isInteger(loc.lesson) || !getLesson(standard.slug, loc.lesson)) return null;
      const question = getQuestions(standard.slug, loc.lesson).find((q) => q.id === loc.questionId);
      if (!question) return null;
      return {
        ...base,
        lesson: loc.lesson,
        question_id: question.id,
        location_label: `${standard.label}, Lesson ${loc.lesson} quiz`,
        page_path: routes.lesson(standard.slug, loc.lesson),
      };
    }
    default:
      return null;
  }
}

/** Sends a problem report. Checked again here; the database adds the daily limit. */
export async function submitReport(input: {
  location: ReportLocation;
  type: ReportType;
  message: string;
  buildId?: string;
}): Promise<ReportResult> {
  if (!getSupabaseEnv()) {
    return { ok: false, error: "Reports aren't available yet: Supabase is not set up." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in to report a problem.", needsLogin: true };

  if (!REPORT_TYPES.some((t) => t.value === input?.type)) {
    return { ok: false, error: "Please choose what kind of problem it is." };
  }
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (message.length < REPORT_MESSAGE_MIN || message.length > REPORT_MESSAGE_MAX) {
    return {
      ok: false,
      error: `Please write between ${REPORT_MESSAGE_MIN} and ${REPORT_MESSAGE_MAX} characters.`,
    };
  }
  const row = locate(input.location);
  if (!row) return { ok: false, error: "We couldn't tell where this problem is. Please reload the page." };

  const buildId =
    typeof input.buildId === "string" && /^[\w.-]{1,100}$/.test(input.buildId)
      ? input.buildId
      : (process.env.NEXT_PUBLIC_BUILD_ID ?? null);

  const supabase = await createClient();
  const { error } = await supabase
    .from("reports")
    .insert({ ...row, type: input.type, message, build_id: buildId });

  if (error) {
    if (error.message?.includes("report_limit")) {
      return {
        ok: false,
        error: `You've sent ${REPORTS_PER_DAY} reports today, which is the daily limit. Please try again tomorrow.`,
      };
    }
    return { ok: false, error: "Could not send your report. Please try again." };
  }
  return { ok: true };
}
