import "server-only";

import { createPrivateKey, createSign } from "node:crypto";

import { CONTENT_REPO } from "./settings";

/*
 * Signing in as the "StudyHub Content Editor" GitHub App. Unlike a personal
 * token it never expires: the server signs a short JSON Web Token with the
 * app's private key, finds the app's installation on the ExamPrep
 * repository, and exchanges the JWT for an installation token that lasts an
 * hour. That token is cached here and renewed 5 minutes before it ends.
 *
 * Env vars (server only; never NEXT_PUBLIC_): GITHUB_APP_ID and
 * GITHUB_APP_PRIVATE_KEY (the whole .pem, with real line breaks or "\n").
 * When both are set the app is used; otherwise the content editor falls
 * back to GITHUB_CONTENT_TOKEN.
 */

const API = process.env.GITHUB_API_URL || "https://api.github.com";
const RENEW_BEFORE_MS = 5 * 60_000;

export function hasGithubApp(): boolean {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY);
}

const base64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

/** A JWT for the app itself, valid for 9 minutes (GitHub allows at most 10). */
export function appJwt(now = Date.now()): string {
  const appId = process.env.GITHUB_APP_ID;
  const pem = process.env.GITHUB_APP_PRIVATE_KEY;
  if (!appId || !pem) throw new Error("GitHub App is not configured");
  const key = createPrivateKey(pem.includes("\\n") ? pem.replace(/\\n/g, "\n") : pem);
  const seconds = Math.floor(now / 1000);
  // Issued 60 s in the past to allow for clock drift, as GitHub recommends.
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ iat: seconds - 60, exp: seconds + 9 * 60, iss: appId }));
  const signature = createSign("RSA-SHA256").update(`${header}.${payload}`).end().sign(key);
  return `${header}.${payload}.${base64url(signature)}`;
}

async function appRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${appJwt()}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "studyhub-content-editor",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = ((await res.json()) as { message?: string }).message ?? message;
    } catch {
      // keep the status text
    }
    console.error("[github-app] request failed", { method, path, status: res.status, message });
    const error = new Error(
      res.status === 404 && path.endsWith("/installation")
        ? "The StudyHub GitHub App is not installed on the ExamPrep repository."
        : message,
    ) as Error & { status: number };
    error.status = res.status;
    throw error;
  }
  return (await res.json()) as T;
}

let cached: { token: string; expiresAt: number } | null = null;
let installationId: number | null = null;

/** An installation token for the ExamPrep repository (cached for its hour). */
export async function getInstallationToken(): Promise<string> {
  if (cached && cached.expiresAt - Date.now() > RENEW_BEFORE_MS) return cached.token;
  if (!installationId) {
    const installation = await appRequest<{ id: number }>(
      "GET",
      `/repos/${CONTENT_REPO.owner}/${CONTENT_REPO.name}/installation`,
    );
    installationId = installation.id;
  }
  try {
    const data = await appRequest<{ token: string; expires_at: string }>(
      "POST",
      `/app/installations/${installationId}/access_tokens`,
      { repositories: [CONTENT_REPO.name] },
    );
    cached = { token: data.token, expiresAt: new Date(data.expires_at).getTime() };
    return data.token;
  } catch (e) {
    // The app may have been reinstalled under a new id: look it up again next time.
    installationId = null;
    cached = null;
    throw e;
  }
}

/** Forget the cached token (for example after GitHub refused it). */
export function clearInstallationToken(): void {
  cached = null;
}
