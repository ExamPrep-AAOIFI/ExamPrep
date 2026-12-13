import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { getAnyStandard } from "@/lib/content/load";

import {
  readQuestion,
  readTerm,
  replaceFrontMatter,
  replaceKeyPointSection,
  replaceLessonCard,
  replaceQuestion,
  replaceTerm,
  splitKeyPoints,
  splitLesson,
  type QuestionFields,
  type TermFields,
} from "./content-files";
import type { EditTarget, EditValue } from "./edit-types";
import { hasGithubToken, readFile } from "./github";
import { adminRoutes } from "./routes";

/*
 * Where each editable part lives, and reading the current file: from
 * GitHub's main branch when the token is set (so the editor sees merged
 * edits before the next deploy), else from this build's content/ folder
 * (read-only: submitting needs the token).
 */

/** Repository path of the file a target lives in, or null if unknown. */
export function targetPath(target: EditTarget): string | null {
  const standard = getAnyStandard(target.standard);
  if (!standard) return null;
  const dir = `content/${standard.folder}`;
  switch (target.kind) {
    case "card":
    case "details": {
      const file = standard.lessonFiles[target.lesson - 1];
      return file ? `${dir}/${file}` : null;
    }
    case "keyPoint":
      return standard.keyPointsFile ? `${dir}/${standard.keyPointsFile}` : null;
    case "term":
      return standard.termsFile ? `${dir}/${standard.termsFile}` : null;
    case "question":
      // Lesson 0 is the standard's mock exam bank.
      if (target.lesson === 0) return `${dir}/questions/mock.yaml`;
      return Number.isInteger(target.lesson) && target.lesson >= 1 && target.lesson <= standard.lessonFiles.length
        ? `${dir}/questions/lesson-${String(target.lesson).padStart(2, "0")}.yaml`
        : null;
  }
}

export type SourceFile = { path: string; text: string; sha: string | null; from: "github" | "local" };

export async function loadSource(repoPath: string): Promise<SourceFile | null> {
  if (hasGithubToken()) {
    try {
      const file = await readFile(repoPath);
      return file ? { path: repoPath, text: file.text, sha: file.sha, from: "github" } : null;
    } catch {
      // GitHub unreachable or the token lacks access: show the built copy.
    }
  }
  if (!repoPath.startsWith("content/") || repoPath.includes("..")) return null;
  try {
    // Scoped to content/ so only that folder is traced into the server bundle.
    const text = readFileSync(path.join(process.cwd(), "content", repoPath.slice("content/".length)), "utf8");
    return { path: repoPath, text, sha: null, from: "local" };
  } catch {
    return null;
  }
}

/** The current value of a target in a file (what the editor starts with). */
export function readTarget(target: EditTarget, text: string): EditValue | null {
  switch (target.kind) {
    case "card":
      return splitLesson(text).cards.find((c) => c.key === target.key)?.text ?? null;
    case "details":
      return splitLesson(text).frontMatter;
    case "keyPoint":
      return splitKeyPoints(text).sections[target.index]?.text ?? null;
    case "term":
      return readTerm(text, target.id);
    case "question":
      return readQuestion(text, target.id);
  }
}

/** The file with the edit applied, or null if the part is no longer there. */
export function applyEdit(target: EditTarget, value: EditValue, text: string): string | null {
  switch (target.kind) {
    case "card":
      return typeof value === "string" ? replaceLessonCard(text, target.key, value) : null;
    case "details":
      return typeof value === "string" ? replaceFrontMatter(text, value) : null;
    case "keyPoint":
      return typeof value === "string" ? replaceKeyPointSection(text, target.index, value) : null;
    case "term":
      return typeof value === "object" ? replaceTerm(text, target.id, value as TermFields) : null;
    case "question":
      return typeof value === "object" ? replaceQuestion(text, target.id, value as QuestionFields) : null;
  }
}

/** A short human label, e.g. "SS 1, Lesson 2: Possession". */
export function targetLabel(target: EditTarget, partTitle?: string): string {
  const label = getAnyStandard(target.standard)?.label ?? target.standard;
  switch (target.kind) {
    case "card":
      return `${label}, Lesson ${target.lesson}: ${partTitle || target.key}`;
    case "details":
      return `${label}, Lesson ${target.lesson}: lesson details`;
    case "keyPoint":
      return `${label} key points: ${partTitle || `section ${target.index + 1}`}`;
    case "term":
      return `${label} term: ${partTitle || target.id}`;
    case "question":
      return target.lesson === 0
        ? `${label} mock exam: ${target.id}`
        : `${label}, Lesson ${target.lesson} quiz: ${target.id}`;
  }
}

/** The editor page for a target. */
export function targetHref(target: EditTarget): string {
  switch (target.kind) {
    case "card":
      return adminRoutes.editCard(target.standard, target.lesson, target.key);
    case "details":
      return adminRoutes.editDetails(target.standard, target.lesson);
    case "keyPoint":
      return adminRoutes.editKeyPoint(target.standard, target.index);
    case "term":
      return adminRoutes.editTerm(target.standard, target.id);
    case "question":
      return adminRoutes.editQuestion(target.standard, target.lesson, target.id);
  }
}

/** Checks a target sent from the browser (shape only; the file decides the rest). */
export function parseTarget(raw: unknown): EditTarget | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  const standard = typeof t.standard === "string" && /^[a-z]+\d+$/.test(t.standard) ? t.standard : null;
  if (!standard || !getAnyStandard(standard)) return null;
  const lesson = Number(t.lesson);
  const id = typeof t.id === "string" && /^[\w.-]{1,120}$/.test(t.id) ? t.id : null;
  switch (t.kind) {
    case "card":
      return Number.isInteger(lesson) && typeof t.key === "string" && /^[\w-]{1,120}$/.test(t.key)
        ? { kind: "card", standard, lesson, key: t.key }
        : null;
    case "details":
      return Number.isInteger(lesson) ? { kind: "details", standard, lesson } : null;
    case "keyPoint":
      return Number.isInteger(Number(t.index)) && Number(t.index) >= 0
        ? { kind: "keyPoint", standard, index: Number(t.index) }
        : null;
    case "term":
      return id ? { kind: "term", standard, id } : null;
    case "question":
      return id && Number.isInteger(lesson) ? { kind: "question", standard, lesson, id } : null;
    default:
      return null;
  }
}
