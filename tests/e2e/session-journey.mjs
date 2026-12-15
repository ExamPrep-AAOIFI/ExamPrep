// One question at a time sessions (My mistakes, daily review, practice
// quiz, daily challenge, speed round): before each answer, the current
// question's explanation and right answer must not be in the page or in any
// response so far. Answers right (or every third wrong with WRONG=1).
//   BASE_URL=… QA_EMAIL=… QA_PASSWORD=… FLOW=mistakes MAX=5 \
//   node --conditions=react-server --import ./scripts/test-loader.mjs tests/e2e/session-journey.mjs
import { BASE, chromium, launchOptions, logIn, newContext } from "./lib.mjs";
import { allQuestions, choice, leaksIn, secretsOf } from "./answers.mjs";

const FLOWS = {
  mistakes: { url: "/practice/mistakes" },
  review: { url: "/practice/review", start: /Start|Begin/ },
  practice: { url: "/practice/quiz", start: /Start practice quiz/ },
  daily: { url: "/challenge/daily", start: /Start today's challenge|Continue|Carry on/ },
  speed: { url: "/challenge/speed", start: /Start|Go/ },
};
const FLOW = process.env.FLOW || "mistakes";
const MAX = Number(process.env.MAX || 5);
const flow = FLOWS[FLOW];
const questions = allQuestions();
const norm = (t) => String(t).replace(/\s+/g, " ").trim();
const results = [];
const ok = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);

const browser = await chromium.launch(launchOptions());
const context = await newContext(browser, { width: 375 });
await logIn(context, process.env.QA_EMAIL, process.env.QA_PASSWORD);
const page = await context.newPage();
let bodies = [];
page.on("response", async (r) => {
  if (!/html|x-component|json|text\/plain/.test(r.headers()["content-type"] ?? "")) return;
  try { bodies.push(await r.text()); } catch {}
});

await page.goto(BASE + flow.url, { waitUntil: "networkidle" });
if (flow.start) {
  const start = page.getByRole("button", { name: flow.start }).or(page.getByRole("link", { name: flow.start }));
  if (await start.count()) {
    await start.first().click();
    await page.waitForURL((u) => u.pathname !== flow.url, { timeout: 45000 }).catch(() => {});
    await page.waitForLoadState("networkidle");
  }
}

/** The bank question whose prompt is on screen (longest match wins). */
async function shownQuestion() {
  const text = norm(await page.locator("main:visible").first().innerText().catch(() => ""));
  const found = questions.filter((q) => text.includes(norm(q.prompt).slice(0, 120)));
  return found.sort((a, b) => b.prompt.length - a.prompt.length)[0] ?? null;
}
const optionButtons = () => page.locator("main:visible [role=radiogroup] [role=radio], main:visible button").filter({ hasText: /^([A-D](\s|Option)|True\s*$|False\s*$)/ });

let answered = 0;
let leaked = [];
for (; answered < MAX; answered++) {
  await page.waitForTimeout(1500);
  const q = await shownQuestion();
  if (!q) break;
  const secrets = secretsOf([q]);
  const before = [await page.content(), ...bodies];
  for (const b of before) for (const l of leaksIn(b, secrets)) leaked.push(`${q.id}: ${l}`);
  const texts = (await optionButtons().allInnerTexts()).map((t) => norm(t.replace(/^[A-D]\s*(Option [A-D]:)?\s*/, "")));
  if (texts.length < 2) break;
  await optionButtons().nth(choice(q, texts, process.env.WRONG === "1" && answered % 3 === 2)).click();
  await page.waitForTimeout(1500);
  // What came back for this answer may hold its own answer; the next question starts clean.
  bodies = [];
  const next = page.getByRole("button", { name: /^(Next|Continue|Next question|See (your )?results|Finish)/ });
  if (await next.count()) await next.first().click().catch(() => {});
}
ok(`${FLOW}: answered ${answered} question(s) with no answer shown before answering`, leaked.length === 0 && answered > 0, leaked.slice(0, 3).join("; ") || `ended on ${page.url().replace(BASE, "")}`);
await browser.close();
console.log(results.join("\n"));
