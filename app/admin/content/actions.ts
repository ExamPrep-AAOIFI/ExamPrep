"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getStaff, NOT_ALLOWED } from "@/lib/admin/auth";
import { questionSections, type QuestionFields, type TermFields } from "@/lib/admin/content-files";
import { applyEdit, parseTarget, readTarget, targetLabel, targetPath } from "@/lib/admin/content-source";
import { UUID } from "@/lib/admin/data";
import type { SubmitEditInput, SubmitEditResult } from "@/lib/admin/edit-types";
import { GithubError, hasGithubToken, MISSING_TOKEN_MESSAGE, readFile } from "@/lib/admin/github";
import { openEditPullRequest } from "@/lib/admin/pull-request";
import { adminRoutes } from "@/lib/admin/routes";
import {
  validateCard,
  validateFrontMatter,
  validateKeyPointSection,
  validateQuestion,
  validateTerm,
  validateWholeFile,
} from "@/lib/admin/validate";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAnyStandard } from "@/lib/content/load";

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
    shuffle_options: r.shuffle_options !== false,
    lesson: Number.isInteger(Number(r.lesson)) && Number(r.lesson) > 0 ? Number(r.lesson) : null,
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
      const lessonCount = getAnyStandard(target.standard)?.lessonFiles.length ?? 0;
      errors =
        target.lesson === 0
          ? // Mock questions re-read a part of any lesson, so the section isn't checked against this file.
            validateQuestion(value as QuestionFields, [], { lessonCount }).errors
          : validateQuestion(value as QuestionFields, questionSections(file.text)).errors;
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

    // 3. Branch, commit, pull request, record and log.
    const partTitle =
      target.kind === "term"
        ? (value as TermFields).term
        : target.kind === "card" || target.kind === "keyPoint"
          ? (/^##\s+(.+?)\s*$/m.exec(value as string)?.[1] ??
            cardTypeLabel(/<!--\s*card:\s*([\w-]+)/.exec(value as string)?.[1]))
          : undefined;
    const title = targetLabel(target, partTitle);
    const result = await openEditPullRequest(db, {
      user,
      kind: "content",
      title,
      location: target,
      files: [{ path: repoPath, before: file.text, after }],
      summary,
      reportIds,
    });
    if (!result.ok) return result;
    revalidatePath(adminRoutes.home);
    revalidatePath("/admin/edits");
    redirect(adminRoutes.edit(result.id));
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
