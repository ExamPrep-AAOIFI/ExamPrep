"use server";

import { refresh, revalidatePath } from "next/cache";

import { getAdmin, getStaff, NOT_ALLOWED } from "@/lib/admin/auth";
import { UUID } from "@/lib/admin/data";
import { closeEditPull, getEdit, syncEdit } from "@/lib/admin/edits";
import { hasGithubToken, MISSING_TOKEN_MESSAGE } from "@/lib/admin/github";
import { logActivity } from "@/lib/admin/log";
import { adminRoutes } from "@/lib/admin/routes";
import { ALLOW_ADMIN_SELF_APPROVAL } from "@/lib/admin/settings";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Reviewing content edits. Only admins approve or reject (checked here,
 * on the server, whatever the page shows). An admin's own edit needs
 * another admin unless ALLOW_ADMIN_SELF_APPROVAL is true. Approving
 * merges the pull request once GitHub's checks pass (syncEdit).
 */

export type EditActionResult = { ok: true; message?: string } | { ok: false; error: string };

function revalidateEdits(id: string) {
  revalidatePath(adminRoutes.home);
  revalidatePath("/admin/edits");
  revalidatePath(adminRoutes.edit(id));
  revalidatePath("/admin/reports");
  revalidatePath("/admin/activity");
}

export async function approveEdit(id: string): Promise<EditActionResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Only admins can approve edits." };
  if (!UUID.test(id)) return { ok: false, error: "That edit could not be found." };
  if (!hasGithubToken()) return { ok: false, error: MISSING_TOKEN_MESSAGE };
  const db = createAdminClient();
  if (!db) return { ok: false, error: "The server needs SUPABASE_SECRET_KEY." };

  const edit = await getEdit(db, id);
  if (!edit) return { ok: false, error: "That edit could not be found." };
  if (edit.status !== "waiting") return { ok: false, error: "Only edits waiting for review can be approved." };
  const own = edit.authorId === admin.id;
  if (own && !ALLOW_ADMIN_SELF_APPROVAL) {
    return { ok: false, error: "This is your own edit: another admin needs to approve it." };
  }

  // Only move from "waiting", so two admins can't approve at once.
  const { data, error } = await db
    .from("content_edits")
    .update({
      status: "approved",
      approved_by: admin.id,
      self_approved: own,
      decided_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "waiting")
    .select("id");
  if (error || !data?.length) {
    console.error("[admin] approve failed", { code: error?.code, message: error?.message ?? "no row" });
    return { ok: false, error: "Could not approve. Please reload and try again." };
  }
  await logActivity(db, {
    actorId: admin.id,
    action: "edit_approve",
    targetType: "edit",
    targetId: id,
    targetLabel: edit.title,
    details: { pr: edit.prNumber, self_approved: own },
  });

  const fresh = await getEdit(db, id);
  const result = fresh ? await syncEdit(fresh) : { message: undefined };
  revalidateEdits(id);
  refresh();
  return { ok: true, message: result.message };
}

export async function rejectEdit(id: string, note: string): Promise<EditActionResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Only admins can reject edits." };
  if (!UUID.test(id)) return { ok: false, error: "That edit could not be found." };
  const text = typeof note === "string" ? note.trim().slice(0, 2000) : "";
  if (text.length < 3) return { ok: false, error: "Please tell the author why (at least 3 characters)." };
  const db = createAdminClient();
  if (!db) return { ok: false, error: "The server needs SUPABASE_SECRET_KEY." };

  const edit = await getEdit(db, id);
  if (!edit) return { ok: false, error: "That edit could not be found." };
  if (!["waiting", "approved", "conflict"].includes(edit.status)) {
    return { ok: false, error: "This edit is already finished." };
  }
  try {
    await closeEditPull(edit, text);
  } catch (e) {
    console.error("[admin] closing pull request failed", { message: (e as Error).message });
    return { ok: false, error: "GitHub could not close the pull request. Please try again." };
  }
  const { error } = await db
    .from("content_edits")
    .update({ status: "rejected", notes: text, decided_at: new Date().toISOString(), approved_by: admin.id })
    .eq("id", id);
  if (error) return { ok: false, error: "Could not save. Please try again." };
  await logActivity(db, {
    actorId: admin.id,
    action: "edit_reject",
    targetType: "edit",
    targetId: id,
    targetLabel: edit.title,
    details: { pr: edit.prNumber, note: text },
  });
  revalidateEdits(id);
  refresh();
  return { ok: true };
}

/** "Check again": refresh checks, preview link and conflicts (and merge if approved). */
export async function checkEditAgain(id: string): Promise<EditActionResult> {
  const user = await getStaff();
  if (!user) return { ok: false, error: NOT_ALLOWED };
  if (!UUID.test(id)) return { ok: false, error: "That edit could not be found." };
  const db = createAdminClient();
  if (!db) return { ok: false, error: "The server needs SUPABASE_SECRET_KEY." };
  const edit = await getEdit(db, id);
  if (!edit) return { ok: false, error: "That edit could not be found." };
  const result = await syncEdit(edit);
  revalidateEdits(id);
  refresh();
  return { ok: true, message: result.message };
}
