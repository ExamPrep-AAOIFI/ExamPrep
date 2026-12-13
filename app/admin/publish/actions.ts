"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAdmin } from "@/lib/admin/auth";
import { PUBLISH_STATUSES, readStatus, setStatus, type PublishStatus } from "@/lib/admin/content-files";
import { GithubError, hasGithubToken, MISSING_TOKEN_MESSAGE, readFile } from "@/lib/admin/github";
import { anyStandardLabel, findPublishItem, STATUS_LABELS } from "@/lib/admin/publishing";
import { openEditPullRequest } from "@/lib/admin/pull-request";
import { adminRoutes } from "@/lib/admin/routes";
import { validateWholeFile } from "@/lib/admin/validate";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * The publish switch (admins only): a status change is a pull request
 * that edits the file's `status:` line, reviewed and merged like any
 * content edit. Students see the change after the merge and the next
 * deployment (pages are prerendered from the files).
 */

export type PublishResult = { ok: false; error: string };

export async function requestStatusChange(path: string, status: PublishStatus): Promise<PublishResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Only admins can change what is published." };
  if (!hasGithubToken()) return { ok: false, error: MISSING_TOKEN_MESSAGE };
  const db = createAdminClient();
  if (!db) return { ok: false, error: "The server needs SUPABASE_SECRET_KEY (see .env.example)." };
  if (!(PUBLISH_STATUSES as readonly string[]).includes(status)) return { ok: false, error: "Choose a status." };
  // Only the files the publish page lists can be changed here.
  const item = typeof path === "string" ? findPublishItem(path) : undefined;
  if (!item) return { ok: false, error: "That file could not be found. Please reload the page." };

  try {
    const file = await readFile(item.path);
    if (!file) return { ok: false, error: "That file is not on GitHub's main branch." };
    if (readStatus(file.text, item.path) === status) {
      return {
        ok: false,
        error: `It is already ${STATUS_LABELS[status]} on GitHub. If students don't see it yet, the next deployment will show it.`,
      };
    }
    const after = setStatus(file.text, item.path, status);
    if (!after || after === file.text) return { ok: false, error: "The status line could not be changed in that file." };
    const problems = validateWholeFile(item.path, after);
    if (problems.length) return { ok: false, error: problems.join(" ") };

    const title = `${item.kind === "standard" ? item.label : `${anyStandardLabel(item.standard)}, ${item.label}`} → ${STATUS_LABELS[status]}`;
    const result = await openEditPullRequest(db, {
      user: admin,
      kind: "publish",
      title,
      location: { kind: "publish", standard: item.standard, lesson: item.lesson ?? null, path: item.path, status },
      files: [{ path: item.path, before: file.text, after }],
      summary: "",
      reportIds: [],
    });
    if (!result.ok) return result;
    revalidatePath(adminRoutes.home);
    revalidatePath("/admin/edits");
    revalidatePath(adminRoutes.publish);
    redirect(adminRoutes.edit(result.id));
  } catch (e) {
    if (e instanceof GithubError) {
      return {
        ok: false,
        error:
          e.status === 401 || e.status === 403
            ? "GitHub refused the token. Check GITHUB_CONTENT_TOKEN's permissions."
            : "GitHub could not take the change right now. Please try again.",
      };
    }
    throw e;
  }
}
