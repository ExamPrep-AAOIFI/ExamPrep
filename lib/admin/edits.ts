import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";

import type { EditTarget } from "./edit-types";
import { EDIT_STATUSES, type EditStatus } from "./edit-types";
import {
  checksFor,
  closePull,
  deleteBranch,
  getPull,
  GithubError,
  hasGithubToken,
  mergePull,
  previewUrl,
} from "./github";
import { logActivity } from "./log";

/*
 * Content edits (public.content_edits): reading them for the queue, and
 * keeping them in step with their pull requests. Writes use the admin
 * client (nobody writes the table with their own session) and happen only
 * after the caller's role was checked.
 */

type Client = Awaited<ReturnType<typeof createClient>>;
type AdminDb = NonNullable<ReturnType<typeof createAdminClient>>;

export type EditFile = { path: string; before: string; after: string };

export type ContentEdit = {
  id: string;
  authorId: string | null;
  kind: "content" | "publish";
  title: string;
  location: EditTarget | Record<string, unknown>;
  files: EditFile[];
  summary: string | null;
  reportIds: string[];
  branch: string;
  headSha: string | null;
  prNumber: number | null;
  prUrl: string | null;
  previewUrl: string | null;
  checks: "pending" | "passed" | "failed" | null;
  status: EditStatus;
  approvedBy: string | null;
  selfApproved: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  decidedAt: string | null;
  mergedAt: string | null;
};

const COLUMNS =
  "id, author_id, kind, title, location, files, summary, report_ids, branch, head_sha, pr_number, pr_url, preview_url, checks, status, approved_by, self_approved, notes, created_at, updated_at, decided_at, merged_at";
const LIST_COLUMNS = COLUMNS.replace("files, ", "");

const s = (v: unknown) => (typeof v === "string" ? v : null);

function toEdit(r: Record<string, unknown>): ContentEdit {
  return {
    id: String(r.id),
    authorId: s(r.author_id),
    kind: r.kind === "publish" ? "publish" : "content",
    title: String(r.title),
    location: (r.location ?? {}) as ContentEdit["location"],
    files: Array.isArray(r.files) ? (r.files as EditFile[]) : [],
    summary: s(r.summary),
    reportIds: Array.isArray(r.report_ids) ? r.report_ids.map(String) : [],
    branch: String(r.branch),
    headSha: s(r.head_sha),
    prNumber: r.pr_number == null ? null : Number(r.pr_number),
    prUrl: s(r.pr_url),
    previewUrl: s(r.preview_url),
    checks: r.checks === "pending" || r.checks === "passed" || r.checks === "failed" ? r.checks : null,
    status: EDIT_STATUSES.includes(r.status as EditStatus) ? (r.status as EditStatus) : "waiting",
    approvedBy: s(r.approved_by),
    selfApproved: r.self_approved === true,
    notes: s(r.notes),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    decidedAt: s(r.decided_at),
    mergedAt: s(r.merged_at),
  };
}

export async function listEdits(
  db: Client,
  view: "waiting" | "history",
): Promise<{ edits: ContentEdit[]; error: boolean }> {
  const statuses = view === "waiting" ? ["waiting", "approved", "conflict"] : ["merged", "rejected"];
  const { data, error } = await db
    .from("content_edits")
    .select(LIST_COLUMNS)
    .in("status", statuses)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    console.error("[admin] edits failed", { code: error.code, message: error.message });
    return { edits: [], error: true };
  }
  return { edits: (data ?? []).map((r) => toEdit(r as unknown as Record<string, unknown>)), error: false };
}

export async function getEdit(db: Client | AdminDb, id: string): Promise<ContentEdit | null> {
  const { data } = await db.from("content_edits").select(COLUMNS).eq("id", id).maybeSingle();
  return data ? toEdit(data as Record<string, unknown>) : null;
}

/** Marks the edit's linked reports Fixed (the database trigger tells each student). */
async function fixLinkedReports(db: AdminDb, edit: ContentEdit) {
  if (!edit.reportIds.length) return;
  const { data } = await db
    .from("reports")
    .select("id, admin_note, status")
    .in("id", edit.reportIds);
  for (const r of data ?? []) {
    if (r.status === "fixed") continue;
    const { error } = await db
      .from("reports")
      .update({ status: "fixed", admin_note: r.admin_note || "Thank you! We corrected this." })
      .eq("id", r.id);
    if (error) console.error("[admin] fixing linked report failed", { id: r.id, message: error.message });
  }
}

export type SyncResult = { edit: ContentEdit; message?: string };

/**
 * Brings an open edit up to date with its pull request: checks, preview
 * link, conflicts, and (once approved and all checks pass) the merge.
 * Safe to call on every page view; does nothing for finished edits.
 */
export async function syncEdit(edit: ContentEdit): Promise<SyncResult> {
  if (!["waiting", "approved", "conflict"].includes(edit.status) || !edit.prNumber) return { edit };
  const db = createAdminClient();
  if (!db || !hasGithubToken()) return { edit };

  const save = async (values: Record<string, unknown>) => {
    const { data, error } = await db.from("content_edits").update(values).eq("id", edit.id).select(COLUMNS).single();
    if (error) {
      console.error("[admin] edit update failed", { code: error.code, message: error.message });
      return edit;
    }
    return toEdit(data as Record<string, unknown>);
  };

  try {
    const pull = await getPull(edit.prNumber);
    if (pull.merged) {
      // Merged on GitHub directly.
      const updated = await save({ status: "merged", merged_at: new Date().toISOString(), head_sha: pull.headSha });
      await fixLinkedReports(db, updated);
      return { edit: updated };
    }
    if (pull.state === "closed") {
      return { edit: await save({ status: "rejected", decided_at: new Date().toISOString(), notes: edit.notes ?? "Closed on GitHub." }) };
    }

    const [checks, preview] = await Promise.all([checksFor(pull.headSha), previewUrl(edit.prNumber).catch(() => null)]);
    const values: Record<string, unknown> = { checks, head_sha: pull.headSha };
    if (preview) values.preview_url = preview;
    if (pull.mergeable === false || pull.mergeableState === "dirty") {
      values.status = "conflict";
    } else if (edit.status === "conflict" && pull.mergeable === true) {
      // The conflict was resolved on GitHub.
      values.status = edit.approvedBy ? "approved" : "waiting";
    }
    let updated = await save(values);

    if (updated.status === "approved" && checks === "passed" && pull.mergeable === true) {
      try {
        await mergePull(edit.prNumber, pull.headSha, edit.title);
      } catch (e) {
        if (e instanceof GithubError && (e.status === 405 || e.status === 409)) {
          updated = await save({ status: "conflict" });
          return { edit: updated, message: "GitHub could not merge it: there is a conflict." };
        }
        throw e;
      }
      updated = await save({ status: "merged", merged_at: new Date().toISOString() });
      await deleteBranch(edit.branch).catch(() => undefined);
      await fixLinkedReports(db, updated);
      await logActivity(db, {
        actorId: updated.approvedBy ?? edit.authorId,
        action: "edit_merge",
        targetType: "edit",
        targetId: edit.id,
        targetLabel: edit.title,
        details: { pr: edit.prNumber, reports: edit.reportIds.length },
      });
      return { edit: updated, message: "Merged. The change goes live with the next deployment." };
    }
    if (updated.status === "approved" && checks === "failed") {
      return { edit: updated, message: "The checks failed, so it was not merged. Open the pull request to see why." };
    }
    if (updated.status === "approved" && checks === "pending") {
      return { edit: updated, message: "Approved. It will be merged when the checks pass (open this page again or tap Check again)." };
    }
    return { edit: updated };
  } catch (e) {
    console.error("[admin] sync failed", { id: edit.id, message: (e as Error).message });
    return { edit, message: "Could not reach GitHub. Please try again." };
  }
}

/** Closes the pull request and deletes its branch (reject). */
export async function closeEditPull(edit: ContentEdit, note: string) {
  if (!edit.prNumber || !hasGithubToken()) return;
  await closePull(edit.prNumber, note ? `Not accepted in StudyHub: ${note}` : undefined);
  await deleteBranch(edit.branch);
}
