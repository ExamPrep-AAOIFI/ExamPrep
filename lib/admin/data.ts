import "server-only";

import type { Role } from "@/lib/auth/profile-types";
import { ROLES } from "@/lib/auth/profile-types";
import { REPORT_STATUSES, REPORT_TYPES, type ReportStatus, type ReportType } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

import { AUDIENCES, type Audience } from "./announcements";
import { REPORT_COLUMNS, toAdminReport, type AdminReport } from "./reports";

/*
 * Reads for the admin pages, with the signed-in user's own session: the
 * policies and the definer functions in the admin migration check the role
 * again. Call only after requireStaff()/requireAdmin().
 */

type Client = Awaited<ReturnType<typeof createClient>>;

export type Overview = {
  newReports: number;
  assignedToMe: number;
  users: number | null;
  liveAnnouncements: number;
  /** Null until the Contact us migration has been run. */
  newMessages: number | null;
  /** Null until the content editor's table exists. */
  editsWaiting: number | null;
};

export async function getOverview(db: Client): Promise<Overview | null> {
  const { data, error } = await db.rpc("admin_overview");
  if (error) {
    console.error("[admin] overview failed", { code: error.code, message: error.message });
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  const edits = await db
    .from("content_edits")
    .select("id", { count: "exact", head: true })
    .eq("status", "waiting");
  return {
    newReports: Number(row?.new_reports ?? 0),
    assignedToMe: Number(row?.assigned_to_me ?? 0),
    users: row?.users == null ? null : Number(row.users),
    liveAnnouncements: Number(row?.live_announcements ?? 0),
    newMessages: row && "new_messages" in row ? Number(row.new_messages ?? 0) : null,
    editsWaiting: edits.error || edits.count == null ? null : edits.count,
  };
}

export type PersonRef = { id: string; username: string | null; displayName: string | null; role: Role };

function toPerson(row: Record<string, unknown>): PersonRef {
  return {
    id: String(row.id),
    username: typeof row.username === "string" ? row.username : null,
    displayName: typeof row.display_name === "string" ? row.display_name : null,
    role: ROLES.includes(row.role as Role) ? (row.role as Role) : "student",
  };
}

export function personName(p: PersonRef | undefined | null): string {
  if (!p) return "Unknown user";
  return p.username ? `@${p.username}` : p.displayName || "No username";
}

/** Usernames for these users (report senders, assignees). */
export async function getPeople(db: Client, ids: string[]): Promise<Map<string, PersonRef>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const { data } = await db.rpc("staff_profiles", { p_ids: unique });
  return new Map(((data ?? []) as Record<string, unknown>[]).map((r) => [String(r.id), toPerson(r)]));
}

export async function getStaffMembers(db: Client): Promise<PersonRef[]> {
  const { data } = await db.rpc("staff_members");
  return ((data ?? []) as Record<string, unknown>[]).map(toPerson);
}

export type ReportFilters = {
  status?: ReportStatus;
  standard?: string;
  type?: ReportType;
  mine?: boolean;
};

/** Reads ?status=&standard=&type=&mine=1 safely. */
export function parseReportFilters(params: Record<string, string | string[] | undefined>): ReportFilters {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const status = one("status");
  const type = one("type");
  const standard = one("standard");
  return {
    status: REPORT_STATUSES.includes(status as ReportStatus) ? (status as ReportStatus) : undefined,
    type: REPORT_TYPES.some((t) => t.value === type) ? (type as ReportType) : undefined,
    standard: standard && /^[a-z]+\d+$/.test(standard) ? standard : undefined,
    mine: one("mine") === "1",
  };
}

export const REPORTS_PAGE_SIZE = 50;

export async function listReports(
  db: Client,
  userId: string,
  filters: ReportFilters,
): Promise<{ reports: AdminReport[]; error: boolean }> {
  let query = db
    .from("reports")
    .select(REPORT_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(REPORTS_PAGE_SIZE);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.standard) query = query.eq("standard", filters.standard);
  if (filters.type) query = query.eq("type", filters.type);
  if (filters.mine) query = query.eq("assigned_to", userId);
  const { data, error } = await query;
  if (error) {
    console.error("[admin] reports failed", { code: error.code, message: error.message });
    return { reports: [], error: true };
  }
  return { reports: (data ?? []).map((r) => toAdminReport(r as Record<string, unknown>)), error: false };
}

export async function getReport(db: Client, id: string): Promise<AdminReport | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db.from("reports").select(REPORT_COLUMNS).eq("id", id).maybeSingle();
  return data ? toAdminReport(data as Record<string, unknown>) : null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// --- Users -------------------------------------------------------------------

export type AdminUser = {
  id: string;
  email: string;
  username: string | null;
  displayName: string | null;
  role: Role;
  suspendedAt: string | null;
  suspendedReason: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  lastActive: string | null;
  lessonsPassed: number;
};

function toAdminUser(r: Record<string, unknown>): AdminUser {
  const s = (v: unknown) => (typeof v === "string" ? v : null);
  return {
    id: String(r.id),
    email: String(r.email ?? ""),
    username: s(r.username),
    displayName: s(r.display_name),
    role: ROLES.includes(r.role as Role) ? (r.role as Role) : "student",
    suspendedAt: s(r.suspended_at),
    suspendedReason: s(r.suspended_reason),
    createdAt: String(r.created_at),
    lastSignInAt: s(r.last_sign_in_at),
    lastActive: s(r.last_active),
    lessonsPassed: Number(r.lessons_passed ?? 0),
  };
}

export const USERS_PAGE_SIZE = 30;

export async function listUsers(
  db: Client,
  search: string,
  page: number,
  pageSize = USERS_PAGE_SIZE,
): Promise<{ users: AdminUser[]; total: number; error: boolean }> {
  const { data, error } = await db.rpc("admin_users", {
    p_search: search || null,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) {
    console.error("[admin] users failed", { code: error.code, message: error.message });
    return { users: [], total: 0, error: true };
  }
  const rows = (data ?? []) as Record<string, unknown>[];
  return { users: rows.map(toAdminUser), total: Number(rows[0]?.total ?? 0), error: false };
}

export async function getAdminUser(db: Client, id: string): Promise<AdminUser | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db.rpc("admin_users", { p_id: id, p_limit: 1 });
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  return row ? toAdminUser(row) : null;
}

// --- Activity log ------------------------------------------------------------

export type ActivityEntry = {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  targetLabel: string | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export const ACTIVITY_PAGE_SIZE = 50;

export async function listActivity(
  db: Client,
  filters: { action?: string; actor?: string; page: number },
): Promise<{ entries: ActivityEntry[]; hasMore: boolean; error: boolean }> {
  const from = (filters.page - 1) * ACTIVITY_PAGE_SIZE;
  let query = db
    .from("admin_activity")
    .select("id, actor_id, action, target_type, target_id, target_label, details, created_at")
    .order("created_at", { ascending: false })
    .range(from, from + ACTIVITY_PAGE_SIZE); // one extra row tells us there is more
  if (filters.action) query = query.eq("action", filters.action);
  if (filters.actor && UUID.test(filters.actor)) query = query.eq("actor_id", filters.actor);
  const { data, error } = await query;
  if (error) {
    console.error("[admin] activity failed", { code: error.code, message: error.message });
    return { entries: [], hasMore: false, error: true };
  }
  const rows = (data ?? []) as Record<string, unknown>[];
  return {
    entries: rows.slice(0, ACTIVITY_PAGE_SIZE).map((r) => ({
      id: String(r.id),
      actorId: typeof r.actor_id === "string" ? r.actor_id : null,
      action: String(r.action),
      targetType: typeof r.target_type === "string" ? r.target_type : null,
      targetId: typeof r.target_id === "string" ? r.target_id : null,
      targetLabel: typeof r.target_label === "string" ? r.target_label : null,
      details: (r.details ?? {}) as Record<string, unknown>,
      createdAt: String(r.created_at),
    })),
    hasMore: rows.length > ACTIVITY_PAGE_SIZE,
    error: false,
  };
}

export async function getActivityActors(db: Client): Promise<PersonRef[]> {
  const { data } = await db.rpc("admin_activity_actors");
  return ((data ?? []) as Record<string, unknown>[]).map((r) => toPerson({ ...r, role: "admin" }));
}

// --- Announcements -----------------------------------------------------------

export type AdminAnnouncement = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  audience: Audience;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  seen: number;
};

function toAnnouncement(r: Record<string, unknown>, seen = 0): AdminAnnouncement {
  return {
    id: String(r.id),
    title: String(r.title),
    message: String(r.message),
    link: typeof r.link === "string" ? r.link : null,
    audience: AUDIENCES.some((a) => a.value === r.audience) ? (r.audience as Audience) : "everyone",
    startsAt: String(r.starts_at),
    endsAt: typeof r.ends_at === "string" ? r.ends_at : null,
    createdAt: String(r.created_at),
    seen,
  };
}

const ANNOUNCEMENT_COLUMNS = "id, title, message, link, audience, starts_at, ends_at, created_at";

export async function listAnnouncements(
  db: Client,
): Promise<{ announcements: AdminAnnouncement[]; error: boolean }> {
  const [{ data, error }, counts] = await Promise.all([
    db.from("announcements").select(ANNOUNCEMENT_COLUMNS).order("starts_at", { ascending: false }).limit(100),
    db.rpc("announcement_read_counts"),
  ]);
  if (error) {
    console.error("[admin] announcements failed", { code: error.code, message: error.message });
    return { announcements: [], error: true };
  }
  const seen = new Map(
    ((counts.data ?? []) as Record<string, unknown>[]).map((c) => [String(c.announcement_id), Number(c.seen)]),
  );
  return {
    announcements: (data ?? []).map((r) =>
      toAnnouncement(r as Record<string, unknown>, seen.get(String(r.id)) ?? 0),
    ),
    error: false,
  };
}

export async function getAnnouncement(db: Client, id: string): Promise<AdminAnnouncement | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db.from("announcements").select(ANNOUNCEMENT_COLUMNS).eq("id", id).maybeSingle();
  return data ? toAnnouncement(data as Record<string, unknown>) : null;
}
