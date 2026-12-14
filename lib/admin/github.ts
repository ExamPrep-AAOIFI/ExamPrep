import "server-only";

import { clearInstallationToken, getInstallationToken, hasGithubApp } from "./github-app";
import { getTokenWarning, noteTokenResponse, type TokenWarning } from "./github-token";
import { BASE_BRANCH, CONTENT_REPO, MERGE_METHOD } from "./settings";

/*
 * A small GitHub REST client for the content editor. Signs in as the
 * StudyHub GitHub App when GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY are set
 * (lib/admin/github-app.ts: never expires), otherwise with the fine-grained
 * token in GITHUB_CONTENT_TOKEN. All of these are server only; never
 * NEXT_PUBLIC_. Without either, hasGithubToken() is false and the editor
 * shows MISSING_TOKEN_MESSAGE instead of submitting.
 */

export const MISSING_TOKEN_MESSAGE =
  "Submitting edits isn't set up yet: the server needs the StudyHub GitHub App (GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY) or GITHUB_CONTENT_TOKEN. See .env.example.";

/** Lets local tests point at a fake API; production always uses GitHub. */
const API = process.env.GITHUB_API_URL || "https://api.github.com";

export function hasGithubToken(): boolean {
  return hasGithubApp() || Boolean(process.env.GITHUB_CONTENT_TOKEN);
}

export class GithubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The token for the next request: the app's installation token, else the personal token. */
async function currentToken(): Promise<{ token: string; app: boolean }> {
  if (hasGithubApp()) {
    try {
      return { token: await getInstallationToken(), app: true };
    } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      throw new GithubError(e instanceof Error ? e.message : "GitHub App sign-in failed", status);
    }
  }
  const token = process.env.GITHUB_CONTENT_TOKEN;
  if (!token) throw new GithubError("missing token", 0);
  return { token, app: false };
}

async function gh<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { token, app } = await currentToken();
  const res = await fetch(`${API}/repos/${CONTENT_REPO.owner}/${CONTENT_REPO.name}${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "studyhub-content-editor",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (app) {
    // Installation tokens last an hour and renew themselves; drop a refused one.
    if (res.status === 401) clearInstallationToken();
  } else {
    // Saves the personal token's expiry date (from GitHub's response header).
    await noteTokenResponse(res, token);
  }
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = ((await res.json()) as { message?: string }).message ?? message;
    } catch {
      // keep the status text
    }
    console.error("[github] request failed", { method, path, status: res.status, message });
    throw new GithubError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** A file on the base branch: its text and blob sha, or null if missing. */
export async function readFile(path: string, ref = BASE_BRANCH): Promise<{ text: string; sha: string } | null> {
  try {
    const data = await gh<{ content: string; encoding: string; sha: string }>(
      "GET",
      `/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
    );
    const text = Buffer.from(data.content, data.encoding === "base64" ? "base64" : "utf8").toString("utf8");
    return { text, sha: data.sha };
  } catch (e) {
    if (e instanceof GithubError && e.status === 404) return null;
    throw e;
  }
}

/** The commit the base branch points at. */
export async function baseHead(): Promise<string> {
  const ref = await gh<{ object: { sha: string } }>("GET", `/git/ref/heads/${BASE_BRANCH}`);
  return ref.object.sha;
}

/**
 * Commits the files on a new branch from `fromSha` (one commit, any number
 * of files) and returns the new commit's sha.
 */
export async function commitOnNewBranch(input: {
  branch: string;
  fromSha: string;
  message: string;
  files: { path: string; text: string }[];
}): Promise<string> {
  const base = await gh<{ tree: { sha: string } }>("GET", `/git/commits/${input.fromSha}`);
  const tree = await gh<{ sha: string }>("POST", "/git/trees", {
    base_tree: base.tree.sha,
    tree: input.files.map((f) => ({ path: f.path, mode: "100644", type: "blob", content: f.text })),
  });
  const commit = await gh<{ sha: string }>("POST", "/git/commits", {
    message: input.message,
    tree: tree.sha,
    parents: [input.fromSha],
  });
  await gh("POST", "/git/refs", { ref: `refs/heads/${input.branch}`, sha: commit.sha });
  return commit.sha;
}

export async function openPullRequest(input: {
  branch: string;
  title: string;
  body: string;
}): Promise<{ number: number; url: string }> {
  const pr = await gh<{ number: number; html_url: string }>("POST", "/pulls", {
    title: input.title,
    head: input.branch,
    base: BASE_BRANCH,
    body: input.body,
  });
  return { number: pr.number, url: pr.html_url };
}

export type PullState = {
  state: "open" | "closed";
  merged: boolean;
  /** null while GitHub is still working it out. */
  mergeable: boolean | null;
  mergeableState: string;
  headSha: string;
};

export async function getPull(number: number): Promise<PullState> {
  const pr = await gh<{
    state: "open" | "closed";
    merged: boolean;
    mergeable: boolean | null;
    mergeable_state: string;
    head: { sha: string };
  }>("GET", `/pulls/${number}`);
  return {
    state: pr.state,
    merged: pr.merged,
    mergeable: pr.mergeable,
    mergeableState: pr.mergeable_state,
    headSha: pr.head.sha,
  };
}

/**
 * The combined result of the checks on a commit: check runs (if the token
 * may read them) and commit statuses (Vercel reports one). "pending" until
 * at least one check has reported and none is still running.
 */
export async function checksFor(sha: string): Promise<"pending" | "passed" | "failed"> {
  const results: ("pending" | "passed" | "failed")[] = [];
  try {
    const runs = await gh<{ check_runs: { status: string; conclusion: string | null }[] }>(
      "GET",
      `/commits/${sha}/check-runs?per_page=100`,
    );
    for (const run of runs.check_runs) {
      if (run.status !== "completed") results.push("pending");
      else results.push(["success", "neutral", "skipped"].includes(run.conclusion ?? "") ? "passed" : "failed");
    }
  } catch (e) {
    // Fine-grained tokens may not be allowed to read check runs: the commit
    // statuses below still count.
    if (!(e instanceof GithubError) || (e.status !== 403 && e.status !== 404)) throw e;
  }
  const status = await gh<{ state: string; statuses: { state: string }[] }>("GET", `/commits/${sha}/status`);
  for (const s of status.statuses) {
    results.push(s.state === "success" ? "passed" : s.state === "pending" ? "pending" : "failed");
  }
  if (results.includes("failed")) return "failed";
  if (results.length === 0 || results.includes("pending")) return "pending";
  return "passed";
}

/** The Vercel preview address, from the Vercel bot's comment on the pull request. */
export async function previewUrl(number: number): Promise<string | null> {
  const comments = await gh<{ user: { login: string } | null; body: string }[]>(
    "GET",
    `/issues/${number}/comments?per_page=100`,
  );
  for (const c of comments) {
    if (!c.user?.login.startsWith("vercel")) continue;
    // The comment starts with "[vc]: #…:<base64 JSON>" holding previewUrl.
    const encoded = /^\[vc\]: #[^:]*:([A-Za-z0-9+/=_-]+)/m.exec(c.body)?.[1];
    if (encoded) {
      try {
        const json = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as {
          projects?: { previewUrl?: string; nextCommitStatus?: string }[];
        };
        const project = json.projects?.find((p) => p.previewUrl);
        if (project?.previewUrl && project.nextCommitStatus !== "FAILED") {
          const url = project.previewUrl.startsWith("http") ? project.previewUrl : `https://${project.previewUrl}`;
          if (/^https:\/\/[\w.-]+\.vercel\.app\/?$/.test(url)) return url;
        }
      } catch {
        // fall through to the link in the table
      }
    }
    const link = /\[Preview\]\((https:\/\/[\w.-]+\.vercel\.app)\/?\)/.exec(c.body)?.[1];
    if (link) return link;
  }
  return null;
}

/** Merges the pull request at exactly this head commit. */
export async function mergePull(number: number, sha: string, title: string): Promise<void> {
  await gh("PUT", `/pulls/${number}/merge`, {
    sha,
    merge_method: MERGE_METHOD,
    commit_title: `${title} (#${number})`,
  });
}

export async function closePull(number: number, comment?: string): Promise<void> {
  if (comment) await gh("POST", `/issues/${number}/comments`, { body: comment });
  await gh("PATCH", `/pulls/${number}`, { state: "closed" });
}

export async function deleteBranch(branch: string): Promise<void> {
  try {
    await gh("DELETE", `/git/refs/heads/${encodePath(branch)}`);
  } catch (e) {
    // Already gone (for example deleted on merge): fine.
    if (!(e instanceof GithubError) || (e.status !== 404 && e.status !== 422)) throw e;
  }
}

/** The repository itself: the smallest call, used to re-check the token. */
async function pingRepository(): Promise<void> {
  try {
    await gh("GET", "");
  } catch {
    // A refused token is recorded by noteTokenResponse.
  }
}

/** Expiry warning for the admin home (null when all is well). */
export function githubTokenWarning(): Promise<TokenWarning | null> {
  return getTokenWarning(pingRepository);
}
