import "server-only";

import { getKeyPoints, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { REPORT_STATUSES, REPORT_TYPES, type ReportStatus, type ReportType } from "@/lib/reports";

import { adminRoutes } from "./routes";

/** A report as the admin pages show it. */
export type AdminReport = {
  id: string;
  userId: string;
  standard: string;
  lesson: number | null;
  cardKey: string | null;
  cardTitle: string | null;
  termId: string | null;
  questionId: string | null;
  keyPoint: string | null;
  locationLabel: string;
  pagePath: string;
  buildId: string | null;
  type: ReportType;
  message: string;
  status: ReportStatus;
  adminNote: string | null;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
};

export const REPORT_COLUMNS =
  "id, user_id, standard, lesson, card_key, card_title, term_id, question_id, key_point, location_label, page_path, build_id, type, message, status, admin_note, assigned_to, created_at, updated_at";

const str = (v: unknown) => (typeof v === "string" ? v : null);

export function toAdminReport(row: Record<string, unknown>): AdminReport {
  const status = REPORT_STATUSES.includes(row.status as ReportStatus)
    ? (row.status as ReportStatus)
    : "new";
  const type = REPORT_TYPES.some((t) => t.value === row.type) ? (row.type as ReportType) : "other";
  return {
    id: String(row.id),
    userId: String(row.user_id),
    standard: String(row.standard),
    lesson: row.lesson == null ? null : Number(row.lesson),
    cardKey: str(row.card_key),
    cardTitle: str(row.card_title),
    termId: str(row.term_id),
    questionId: str(row.question_id),
    keyPoint: str(row.key_point),
    locationLabel: String(row.location_label),
    pagePath: String(row.page_path),
    buildId: str(row.build_id),
    type,
    message: String(row.message),
    status,
    adminNote: str(row.admin_note),
    assignedTo: str(row.assigned_to),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/** Where the report points: a short "what" line and a link to that exact place. */
export function reportTarget(r: AdminReport): { what: string; href: string } {
  if (r.questionId && r.lesson) {
    return {
      what: `Question ${r.questionId}`,
      href: `${adminRoutes.questions(r.standard, r.lesson)}#q-${r.questionId}`,
    };
  }
  if (r.termId) {
    return { what: `Term ${r.termId}`, href: `${routes.terms(r.standard)}#term-${r.termId}` };
  }
  if (r.keyPoint) {
    const index = getKeyPoints(r.standard)?.sections.findIndex((s) => s.title === r.keyPoint) ?? -1;
    return {
      what: r.keyPoint,
      href: index >= 0 ? `${routes.keyPoints(r.standard)}#kp-${index + 1}` : routes.keyPoints(r.standard),
    };
  }
  if (r.cardKey && r.lesson) {
    return {
      what: r.cardTitle || r.cardKey,
      href: `${routes.lesson(r.standard, r.lesson)}#${encodeURIComponent(r.cardKey)}`,
    };
  }
  return { what: r.locationLabel, href: r.pagePath };
}

/** Standards that reports can point to, for the filter. */
export function reportStandardLabel(slug: string): string {
  return getStandard(slug)?.label ?? slug;
}
