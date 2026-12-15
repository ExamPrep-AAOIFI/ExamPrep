// Visits every page as one persona at 375/768/1280 px (and the four themes
// at 375 px) and reports sideways scrolling, console errors, failed
// requests and unlabelled controls. Screenshots go to $SHOTS (optional).
//
//   BASE_URL=http://localhost:3000 PERSONA=anon node tests/e2e/pages.mjs
//   BASE_URL=… PERSONA=student QA_EMAIL=… QA_PASSWORD=… node tests/e2e/pages.mjs
import { mkdirSync } from "node:fs";

import { BASE, chromium, launchOptions, layoutProblems, logIn, newContext, watch } from "./lib.mjs";

const PERSONA = process.env.PERSONA || "anon";
const SHOTS = process.env.SHOTS;
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

const STANDARD_PAGES = [
  "/standards/ss01", "/standards/ss01/key-points", "/standards/ss01/terms",
  "/standards/ss01/lessons/1", "/standards/ss01/lessons/1/key-points", "/standards/ss01/lessons/1/terms",
  "/standards/ss01/lessons/2", "/standards/ss02", "/standards/ss02/lessons/1", "/standards/ss03", "/standards/ss03/lessons/1",
];
const PUBLIC = ["/", "/welcome", "/guide", "/learn", "/login", "/signup", "/forgot-password", "/login-help", "/disclaimer", "/privacy", "/terms", "/status", ...STANDARD_PAGES];
const STUDENT = [
  "/", "/learn", "/practice", "/challenge", "/profile", "/progress", "/plan", "/recap", "/notifications",
  ...STANDARD_PAGES, "/standards/ss01/lessons/1/quiz", "/standards/ss01/test",
  "/practice/flashcards", "/practice/flashcards?mode=browse", "/practice/quiz", "/practice/mock", "/practice/review", "/practice/mistakes",
  "/challenge/daily", "/challenge/speed", "/challenge/duel", "/challenge/teams", "/challenge/league", "/challenge/mine",
  "/profile/edit", "/profile/learning", "/profile/settings", "/profile/support", "/profile/goal", "/profile/daily-goal",
  "/profile/daily-review", "/profile/certificate", "/profile/bookmarks", "/profile/reports", "/profile/appearance",
  "/profile/notification-settings", "/profile/league", "/profile/privacy", "/profile/language", "/profile/account",
  "/profile/help", "/profile/contact", "/profile/contact?topic=feature", "/profile/messages", "/profile/whats-new",
  "/profile/about", "/profile/about/licences", "/profile/badges", "/profile/friends", "/profile/partner",
];
const ADMIN = [
  "/admin", "/admin/reports", "/admin/inbox", "/admin/login-help", "/admin/users", "/admin/announcements", "/admin/announcements/new",
  "/admin/activity", "/admin/content", "/admin/content/ss01", "/admin/content/ss01/lessons/1", "/admin/edits", "/admin/publish",
  "/admin/exports", "/admin/stats", "/admin/quality", "/admin/exam", "/admin/exam-windows", "/admin/certificates",
  "/admin/preview/ss01", "/admin/questions/ss01/1",
];

const pages = { anon: PUBLIC, student: STUDENT, learn: STUDENT, admin: [...ADMIN, "/", "/profile"] }[PERSONA] ?? PUBLIC;
const runs = [
  ...[375, 768, 1280].map((width) => ({ width, theme: "ivory" })),
  ...["white", "dark", "night"].map((theme) => ({ width: 375, theme })),
];

const browser = await chromium.launch(launchOptions());
const report = [];
for (const run of runs) {
  const context = await newContext(browser, { width: run.width, height: run.width < 700 ? 812 : 900, theme: run.theme });
  if (PERSONA !== "anon") await logIn(context, process.env.QA_EMAIL, process.env.QA_PASSWORD);
  for (const path of pages) {
    if (ONLY && !ONLY.test(path)) continue;
    const page = await context.newPage();
    const problems = watch(page);
    let status = 0;
    try {
      const res = await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
      status = res?.status() ?? 0;
      await page.waitForTimeout(400);
      problems.push(...(await layoutProblems(page)));
      if (SHOTS && (run.width !== 768 || run.theme === "ivory")) {
        mkdirSync(SHOTS, { recursive: true });
        const name = `${PERSONA}-${run.theme}-${run.width}${path.replace(/[/?=&]/g, "_") || "_home"}.png`;
        await page.screenshot({ path: `${SHOTS}/${name}`, fullPage: true });
      }
    } catch (e) {
      problems.push(`load: ${String(e.message).split("\n")[0]}`);
    }
    const finalPath = new URL(page.url()).pathname;
    report.push({ run: `${run.theme}@${run.width}`, path, status, landed: finalPath, problems });
    await page.close();
  }
  await context.close();
}
await browser.close();

let bad = 0;
for (const r of report) {
  if (r.problems.length || r.status >= 400) {
    bad++;
    console.log(`✗ ${r.run} ${r.path} [${r.status} → ${r.landed}]`);
    for (const p of r.problems) console.log(`    ${p}`);
  }
}
console.log(`${report.length - bad} of ${report.length} page loads clean (${PERSONA}).`);
process.exitCode = bad ? 1 : 0;
