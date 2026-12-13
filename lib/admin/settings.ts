/*
 * Rules for the content editor, in one place. Read on the server, where
 * they are enforced; the pages only reflect them.
 */

/**
 * May an admin approve their own edit? When false, an admin's own edit
 * needs another admin. Such approvals show "Self-approved" in the history.
 */
export const ALLOW_ADMIN_SELF_APPROVAL = true;

/** The repository the editor opens pull requests on. */
export const CONTENT_REPO = { owner: "ExamPrep-AAOIFI", name: "ExamPrep" } as const;

/** The branch edits start from and merge into. */
export const BASE_BRANCH = "main";

/** How approved pull requests are merged. */
export const MERGE_METHOD = "squash" as const;

/** Editor reminder, shown above every form and in each pull request. */
export const COPYRIGHT_REMINDER =
  "Write in your own words; never copy AAOIFI text. Include the clause reference.";

/** Question quality (/admin/quality): flag only questions answered at least this often. */
export const QUALITY_MIN_ANSWERS = 10;
/** Under this share correct: "Check this question" (it may contain a mistake). */
export const QUALITY_HARD_BELOW = 0.3;
/** Over this share correct: "Very easy". */
export const QUALITY_EASY_ABOVE = 0.95;

/** Periods on the stats page, in days. */
export const STATS_PERIODS = [7, 30, 90] as const;

/** Warn admins when the content editor's GitHub token expires within this many days. */
export const TOKEN_WARNING_DAYS = 14;
/** Check the token's expiry again (one small GitHub call) after this many hours. */
export const TOKEN_CHECK_HOURS = 12;
