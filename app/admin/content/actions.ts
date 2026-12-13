"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getStaff, NOT_ALLOWED } from "@/lib/admin/auth";
import { questionSections, type QuestionFields, type TermFields } from "@/lib/admin/content-files";
import { applyEdit, parseTarget, readTarget, targetLabel, targetPath } from "@/lib/admin/content-source";
import { UUID } from "@/lib/admin/data";
import type { SubmitEditInput, SubmitEditResult } from "@/lib/admin/edit-types";
import {
  baseHead,
  commitOnNewBranch,
  GithubError,
  hasGithubToken,
  MISSING_TOKEN_MESSAGE,
  openPullRequest,
  readFile,
} from "@/lib/admin/github";
import { logActivity } from "@/lib/admin/log";
import { adminRoutes } from "@/lib/admin/routes";
import { COPYRIGHT_REMINDER } from "@/lib/admin/settings";
import {
  validateCard,
  validateFrontMatter,
  validateKeyPointSection,
  validateQuestion,
  validateTerm,
  validateWholeFile,
} from "@/lib/admin/validate";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Submits an edit from the content editor (reviewers and admins): checks
 * it again, applies it to the file as it is on GitHub's main branch, and
 * opens a pull request on a new branch. The edit then waits for an admin
 * in /admin/edits. Nothing changes for students until it is merged and
 * deployed.
 */

const STRING_MAX = 60_000;

function cleanTerm(v: unknown): TermFields | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const s = (x: unknown) => (typeof x === "string" ? x.slice(0, 2000) : "");
  return {
    term: s(r.term),
    arabic: s(r.arabic),
    category: r.category === "finance" ? "finance" : "arabic",
    meaning: s(r.meaning),
    example: s(r.example),
    non_example: s(r.non_example),
    search: s(r.search),
  };
}

function cleanQuestion(v: unknown, id: string): QuestionFields | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const s = (x: unknown) => (typeof x === "string" ? x.slice(0, 2000) : "");
  const options = Array.isArray(r.options)
    ? (r.options as Record<string, unknown>[]).slice(0, 8).map((o) => ({
        text: s(o?.text),
        correct: o?.correct === true,
        why: s(o?.why),
      }))
    : [];
  return {
    id,
    type: s(r.type) as QuestionFields["type"],
    difficulty: s(r.difficulty) as QuestionFields["difficulty"],
    clause: s(r.clause),
    section: s(r.section),
    prompt: s(r.prompt),
    explanation: s(r.explanation),
    answer: r.answer === true,
    options,
  };
}

export async function submitEdit(input: SubmitEditInput): Promise<SubmitEditResult> {
  const user = await getStaff();
  if (!user) return { ok: false, error: NOT_ALLOWED };
  if (!hasGithubToken()) return { ok: false, error: MISSING_TOKEN_MESSAGE };
  const db = createAdminClient();
  if (!db) {
    return { ok: false, error: "The editor isn't set up yet: the server needs SUPABASE_SECRET_KEY (see .env.example)." };
  }

  const target = parseTarget(input?.target);
  if (!target) return { ok: false, error: "We couldn't tell what you are editing. Please reload the page." };
  const repoPath = targetPath(target);
  if (!repoPath) return { ok: false, error: "That part could not be found. Please reload the page." };

  // 1. Check the value itself.
  let value: string | TermFields | QuestionFields | null = null;
  let errors: string[] = [];
  if (target.kind === "term") {
    value = cleanTerm(input.value);
    if (value) errors = validateTerm(value).errors;
  } else if (target.kind === "question") {
    value = cleanQuestion(input.value, target.id);
  } else {
    value = typeof input.value === "string" && input.value.length <= STRING_MAX ? input.value : null;
    if (value !== null) {
      errors =
        target.kind === "card"
          ? validateCard(value).errors
          : target.kind === "details"
            ? validateFrontMatter(value).errors
            : validateKeyPointSection(value).errors;
    }
  }
  if (value === null) return { ok: false, error: "The edit could not be read. Please try again." };

  const reportIds = Array.isArray(input.reportIds)
    ? [...new Set(input.reportIds.filter((id) => typeof id === "string" && UUID.test(id)))].slice(0, 10)
    : [];
  const summary = typeof input.summary === "string" ? input.summary.trim().slice(0, 1000) : "";

  try {
    // 2. The file as it is now on main.
    const file = await readFile(repoPath);
    if (!file) return { ok: false, error: "That file is not on GitHub's main branch. Please reload." };
    if (input.baseSha && file.sha !== input.baseSha) {
      return {
        ok: false,
        error:
          "This file changed on GitHub since you opened the editor. Copy your text, reload the page, and apply your change again.",
      };
    }
    if (target.kind === "question") {
      errors = validateQuestion(value as QuestionFields, questionSections(file.text)).errors;
    }
    if (errors.length) return { ok: false, error: errors.join(" ") };

    const before = readTarget(target, file.text);
    const after = applyEdit(target, value, file.text);
    if (before === null || after === null) {
      return { ok: false, error: "That part is no longer in the file (it may have been renamed). Please reload." };
    }
    const fileErrors = validateWholeFile(repoPath, after);
    if (fileErrors.length) return { ok: false, error: fileErrors.join(" ") };
    if (after === file.text) return { ok: false, error: "There are no changes to submit." };

    // 3. Branch, commit and pull request.
    const partTitle =
      target.kind === "term"
        ? (value as TermFields).term
        : target.kind === "card" || target.kind === "keyPoint"
          ? (/^##\s+(.+?)\s*$/m.exec(value as string)?.[1] ??
            cardTypeLabel(/<!--\s*card:\s*([\w-]+)/.exec(value as string)?.[1]))
          : undefined;
    const title = targetLabel(target, partTitle).slice(0, 200);
    const id = randomUUID();
    const branch = `content/edit-${id.slice(0, 8)}`;
    const head = await baseHead();
    const author = user.username ? `@${user.username}` : user.displayName;
    const commitSha = await commitOnNewBranch({
      branch,
      fromSha: head,
      message: `Content: ${title}\n\nSubmitted in the StudyHub editor by ${author}.`,
      files: [{ path: repoPath, text: after }],
    });
    const pr = await openPullRequest({
      branch,
      title: `Content: ${title}`,
      body: [
        `Submitted in the StudyHub editor by **${author}** (${user.role}).`,
        "",
        summary ? `> ${summary.replace(/\n/g, "\n> ")}\n` : "",
        `File: \`${repoPath}\``,
        reportIds.length ? `Linked reports: ${reportIds.length} (marked Fixed when this is merged).` : "",
        "",
        `_${COPYRIGHT_REMINDER}_`,
        "",
        "Review and approve it in StudyHub → Admin → Content edits. The app merges it once an admin approves and the checks pass.",
      ]
        .filter((l) => l !== "")
        .join("\n"),
    });

    // 4. Record it.
    const { error } = await db.from("content_edits").insert({
      id,
      author_id: user.id,
      kind: "content",
      title,
      location: target,
      files: [{ path: repoPath, before: file.text, after }],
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
      action: "edit_submit",
      targetType: "edit",
      targetId: id,
      targetLabel: title,
      details: { pr: pr.number, file: repoPath, reports: reportIds.length },
    });
    revalidatePath(adminRoutes.home);
    revalidatePath("/admin/edits");
    redirect(adminRoutes.edit(id));
  } catch (e) {
    if (e instanceof GithubError) {
      return {
        ok: false,
        error:
          e.status === 401 || e.status === 403
            ? "GitHub refused the token. Check GITHUB_CONTENT_TOKEN's permissions (see the set-up notes)."
            : "GitHub could not take the edit right now. Please try again.",
      };
    }
    throw e;
  }
}

/** "Overview card" for a card without a heading. */
function cardTypeLabel(type: string | undefined): string | undefined {
  return type ? `${type[0].toUpperCase()}${type.slice(1)} card` : undefined;
}
