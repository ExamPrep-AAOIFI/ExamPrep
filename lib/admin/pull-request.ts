import "server-only";

import { randomUUID } from "node:crypto";

import type { CurrentUser } from "@/lib/auth/profile";
import type { createAdminClient } from "@/lib/supabase/admin";

import { baseHead, commitOnNewBranch, openPullRequest } from "./github";
import { logActivity } from "./log";
import { COPYRIGHT_REMINDER } from "./settings";

type AdminDb = NonNullable<ReturnType<typeof createAdminClient>>;

/*
 * The shared last step of an edit or a publish change: a new branch from
 * main with one commit, a pull request, a content_edits row and an
 * activity log entry. The caller has checked the role, the values and
 * that the files changed. Throws GithubError when GitHub refuses.
 */
export async function openEditPullRequest(
  db: AdminDb,
  input: {
    user: Pick<CurrentUser, "id" | "username" | "displayName" | "role">;
    kind: "content" | "publish";
    title: string;
    location: Record<string, unknown>;
    files: { path: string; before: string; after: string }[];
    summary: string;
    reportIds: string[];
  },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { user, kind, files, summary, reportIds } = input;
  const title = input.title.slice(0, 200);
  const prefix = kind === "publish" ? "Publish" : "Content";
  const id = randomUUID();
  const branch = `content/${kind === "publish" ? "publish" : "edit"}-${id.slice(0, 8)}`;
  const author = user.username ? `@${user.username}` : (user.displayName ?? "a staff member");

  const head = await baseHead();
  const commitSha = await commitOnNewBranch({
    branch,
    fromSha: head,
    message: `${prefix}: ${title}\n\nSubmitted in the StudyHub admin area by ${author}.`,
    files: files.map((f) => ({ path: f.path, text: f.after })),
  });
  const pr = await openPullRequest({
    branch,
    title: `${prefix}: ${title}`,
    body: [
      `Submitted in the StudyHub admin area by **${author}** (${user.role}).`,
      summary ? `\n> ${summary.replace(/\n/g, "\n> ")}\n` : "",
      `File${files.length === 1 ? "" : "s"}: ${files.map((f) => `\`${f.path}\``).join(", ")}`,
      reportIds.length ? `Linked reports: ${reportIds.length} (marked Fixed when this is merged).` : "",
      kind === "content" ? `\n_${COPYRIGHT_REMINDER}_` : "",
      "\nReview and approve it in StudyHub → Admin → Content edits. The app merges it once an admin approves and the checks pass.",
    ]
      .filter(Boolean)
      .join("\n"),
  });

  const { error } = await db.from("content_edits").insert({
    id,
    author_id: user.id,
    kind,
    title,
    location: input.location,
    files,
    summary: summary || null,
    report_ids: reportIds,
    branch,
    base_sha: head,
    head_sha: commitSha,
    pr_number: pr.number,
    pr_url: pr.url,
    checks: "pending",
    status: "waiting",
  });
  if (error) {
    console.error("[admin] saving edit failed", { code: error.code, message: error.message });
    return {
      ok: false,
      error: `The pull request was opened (#${pr.number}) but could not be saved in StudyHub. Has the content_edits migration been run?`,
    };
  }
  await logActivity(db, {
    actorId: user.id,
    action: kind === "publish" ? "publish_change" : "edit_submit",
    targetType: "edit",
    targetId: id,
    targetLabel: title,
    details: { pr: pr.number, files: files.map((f) => f.path), reports: reportIds.length },
  });
  return { ok: true, id };
}
