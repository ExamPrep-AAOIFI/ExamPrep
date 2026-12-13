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
