// Mock exams as one CPSS student: no answers anywhere before "Finish exam",
// results after it, and a finished attempt can't be answered again.
//   BASE_URL=… QA_EMAIL=… QA_PASSWORD=… PAPER=2 \
//   node --conditions=react-server --import ./scripts/test-loader.mjs tests/e2e/mock-journey.mjs
// PAPER=mixed takes a mixed mock. LEAVE_OPEN=1 stops before finishing and
// prints the attempt URL (for the time-limit check).
import { BASE, chromium, launchOptions, logIn, newContext } from "./lib.mjs";
import { allQuestions, choice, findShown, leaksIn, secretsOf } from "./answers.mjs";

const PAPER = process.env.PAPER || "2";
const questions = allQuestions();
const secrets = secretsOf(questions);
const results = [];
const ok = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);

const browser = await chromium.launch(launchOptions());
const context = await newContext(browser, { width: 375 });
await logIn(context, process.env.QA_EMAIL, process.env.QA_PASSWORD);
const page = await context.newPage();
const bodies = [];
page.on("response", async (r) => {
  if (!/html|x-component|json|text\/plain/.test(r.headers()["content-type"] ?? "")) return;
  try { bodies.push(await r.text()); } catch {}
});

await page.goto(`${BASE}/practice/mock`, { waitUntil: "networkidle" });
await page.getByRole("radio", { name: PAPER === "mixed" ? /^Mixed/ : new RegExp(`^Mock ${PAPER}\\b`) }).first().click().catch(async () => {
  await page.getByText(PAPER === "mixed" ? "Mixed" : `Mock ${PAPER}`, { exact: true }).first().click();
});
const start = page.getByRole("button", { name: PAPER === "mixed" ? /Start a mixed mock/ : new RegExp(`Start Mock ${PAPER}|Continue`) });
await Promise.all([page.waitForURL(/\/practice\/mock\/[0-9a-f-]{36}/, { timeout: 45000 }), start.first().click()]);
const attemptUrl = page.url();
await page.waitForSelector("fieldset legend", { timeout: 30000 });

const leaks = new Set(leaksIn(await page.content(), secrets));
let n = 0;
for (;;) {
  const prompt = await page.locator("fieldset legend > span").nth(1).innerText();
  const optionTexts = (await page.locator("[role=radiogroup] [role=radio]").allInnerTexts()).map((t) => t.replace(/^[A-D]\s*/, ""));
  const q = findShown(questions, prompt);
  if (!q) throw new Error(`question not in the bank: ${JSON.stringify(prompt)}`);
  await page.locator("[role=radiogroup] [role=radio]").nth(choice(q, optionTexts, n % 3 === 2)).click();
  await page.waitForTimeout(400);
  n++;
  for (const b of bodies.splice(0)) for (const l of leaksIn(b, secrets)) leaks.add(l);
  if (await page.getByRole("button", { name: "Finish exam" }).count()) break;
  await page.getByRole("button", { name: /^Next/ }).click();
}
for (const l of leaksIn(await page.content(), secrets)) leaks.add(l);
ok(`mock ${PAPER}: no answers before finishing (${n} questions)`, leaks.size === 0, [...leaks].slice(0, 3).join("; "));

if (process.env.LEAVE_OPEN) {
  console.log(`OPEN ${attemptUrl}`);
} else {
  await page.getByRole("button", { name: "Finish exam" }).last().click();
  await Promise.all([page.waitForURL(/results/, { timeout: 45000 }), page.getByRole("button", { name: /Finish and see results/ }).click()]);
  await page.waitForLoadState("networkidle");
  await page.getByText(/\d+ of \d+ correct/).first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.getByText("Review your answers").first().waitFor({ timeout: 30000 }).catch(() => {});
  const text = await page.locator("body").innerText();
  ok(`mock ${PAPER}: results show the score`, /%|\d+ of \d+/.test(text), page.url().replace(BASE, ""));
  ok(`mock ${PAPER}: review shows explanations after finishing`, leaksIn(await page.content(), secrets).length > 0);
  await page.goto(attemptUrl, { waitUntil: "networkidle" });
  ok(`mock ${PAPER}: finished attempt can't be answered again`, (await page.locator("fieldset legend").count()) === 0, page.url().replace(BASE, ""));
}
await browser.close();
console.log(results.join("\n"));
