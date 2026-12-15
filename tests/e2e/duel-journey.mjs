// A live duel between two test students: A challenges B by username, B
// accepts, both answer every round. Before each player answers, the current
// question's answer must not be in their page or responses, even after the
// other player has answered.
//   BASE_URL=… QA_PASSWORD=… QA_EMAIL=… QA_EMAIL_B=… QA_USERNAME_B=… \
//   node --conditions=react-server --import ./scripts/test-loader.mjs tests/e2e/duel-journey.mjs
import { BASE, chromium, launchOptions, logIn, newContext } from "./lib.mjs";
import { allQuestions, choice, secretsOf } from "./answers.mjs";

const questions = allQuestions();
const norm = (t) => String(t).replace(/\s+/g, " ").trim();
const results = [];
const ok = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);

const browser = await chromium.launch(launchOptions());
async function player(email) {
  const context = await newContext(browser, { width: 375 });
  await logIn(context, email, process.env.QA_PASSWORD);
  const page = await context.newPage();
  const p = { page, bodies: [] };
  page.on("response", async (r) => {
    if (!/html|x-component|json|text\/plain/.test(r.headers()["content-type"] ?? "")) return;
    try { p.bodies.push(await r.text()); } catch {}
  });
  return p;
}
const a = await player(process.env.QA_EMAIL);
const b = await player(process.env.QA_EMAIL_B);

// A: find B, pick the first standard, send.
await a.page.goto(`${BASE}/challenge/duel?username=${process.env.QA_USERNAME_B}`, { waitUntil: "networkidle" });
const find = a.page.locator("form button[type=submit]").first();
if (!(await a.page.locator("input[name=standard]").count())) await find.click();
await a.page.locator("input[name=standard]").first().waitFor({ timeout: 30000 });
await a.page.locator("input[name=standard]").first().check();
await Promise.all([a.page.waitForURL(/\/challenge\/match\/[0-9a-f-]{36}/, { timeout: 45000 }), a.page.getByRole("button", { name: /Send|Challenge/ }).last().click()]);
const matchUrl = a.page.url();

// B: accept.
await b.page.goto(matchUrl, { waitUntil: "networkidle" });
await b.page.getByRole("button", { name: /Accept and play/ }).click();

const options = (p) => p.page.locator("main:visible [role=radio]");
async function shown(p) {
  const text = norm(await p.page.locator("main:visible").first().innerText().catch(() => ""));
  return questions.filter((q) => text.includes(norm(q.prompt).slice(0, 120))).sort((x, y) => y.prompt.length - x.prompt.length)[0] ?? null;
}
async function answer(p, who, wrong) {
  const q = await shown(p);
  if (!q || (await options(p).count()) < 2) return null;
  const secrets = secretsOf([q]);
  // Explanation text of this question anywhere, or a reply that carries this
  // question together with a filled-in correctIndex (between rounds, replies
  // rightly carry the last round's answer, so the general patterns don't apply).
  const flat = (x) => norm(x.replace(/\\n/g, " ").replace(/\\"/g, '"'));
  const snippet = norm(q.prompt).slice(0, 60);
  const leaks = [await p.page.content(), ...p.bodies].flatMap((x) => {
    const f = flat(x);
    const found = secrets.filter((t) => f.includes(t)).map((t) => `explanation "${t.slice(0, 40)}…"`);
    if (f.includes(snippet) && /"correctIndex"\s*:\s*\d/.test(f) && /"mine"\s*:\s*\{/.test(f)) found.push("reply with this question and its correctIndex");
    return found;
  });
  const texts = (await options(p).allInnerTexts()).map((t) => norm(t.replace(/^[A-D]\s*(Option [A-D]:)?\s*/, "")));
  await options(p).nth(choice(q, texts, wrong)).click();
  // The reply to this answer holds its own answer; the next question starts clean.
  await p.page.waitForTimeout(1500);
  p.bodies = [];
  return { id: q.id, who, leaks };
}

const seen = [];
const deadline = Date.now() + 6 * 60_000;
while (Date.now() < deadline) {
  if (/Your answers|Rematch|Start a new one/.test(await a.page.locator("main:visible").first().innerText().catch(() => ""))) break;
  // A answers first; then B, who must not see A's result or the answer.
  const ra = await answer(a, "A", false);
  if (ra) { seen.push(ra); await b.page.waitForTimeout(2500); }
  const rb = await answer(b, "B", true);
  if (rb) seen.push(rb);
  await a.page.waitForTimeout(2000);
}
const leaks = seen.flatMap((s) => s.leaks.map((l) => `${s.who} ${s.id}: ${l}`));
ok(`duel: ${seen.length} answers, none shown the answer beforehand`, seen.length > 0 && leaks.length === 0, leaks.slice(0, 3).join("; "));
const finalA = norm(await a.page.locator("main:visible").first().innerText());
ok("duel: final screen with the result", /Your answers|won|lost|draw|Rematch/i.test(finalA), finalA.slice(0, 120));
console.log(`MATCH ${matchUrl}`);
await browser.close();
console.log(results.join("\n"));
