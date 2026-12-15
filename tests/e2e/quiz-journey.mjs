// Lesson quizzes end to end as one CPSS student: no answers in the page,
// the RSC payload or any response before submitting; then pass (or fail)
// with the real answers, and check the rules around it.
//   BASE_URL=… QA_EMAIL=… QA_PASSWORD=… STANDARD=ss01 LESSONS=1-6 \
//   node --conditions=react-server --import ./scripts/test-loader.mjs tests/e2e/quiz-journey.mjs
import { BASE, chromium, launchOptions, logIn, newContext } from "./lib.mjs";
import { allQuestions, choice, findShown, leaksIn, secretsOf } from "./answers.mjs";

const STANDARD = process.env.STANDARD || "ss01";
const [from, to] = (process.env.LESSONS || "1-1").split("-").map(Number);
const FAIL_FIRST = process.env.FAIL_FIRST === "1";
// MODE=test takes the standard test instead (/standards/<s>/test).
const TEST = process.env.MODE === "test";
const questions = allQuestions().filter((q) => q.standard === STANDARD);
const secrets = secretsOf(questions);
const results = [];
const ok = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);

/** Records every text response, to search for leaks. */
function record(page) {
  const bodies = [];
  page.on("response", async (r) => {
    const type = r.headers()["content-type"] ?? "";
    if (!/html|x-component|json|text\/plain/.test(type)) return;
    try { bodies.push(await r.text()); } catch {}
  });
  return bodies;
}

/** Answers every question on the quiz screen; returns the leaks seen before submitting. */
export async function answerAll(page, bodies, { wrong = 0 } = {}) {
  await page.waitForSelector("fieldset legend", { timeout: 30000 });
  const leaks = new Set(leaksIn(await page.content(), secrets));
  for (const b of bodies) for (const l of leaksIn(b, secrets)) leaks.add(l);
  let n = 0;
  for (;;) {
    const prompt = await page.locator("fieldset legend > span").nth(1).innerText();
    const optionTexts = await page.locator('[role=radiogroup] [role=radio] span.min-w-0').allInnerTexts();
    const q = findShown(questions, prompt);
    if (!q) throw new Error(`question not in the bank: ${JSON.stringify(prompt)}`);
    const pick = choice(q, optionTexts, n < wrong);
    await page.locator("[role=radiogroup] [role=radio]").nth(pick).click();
    n++;
    for (const b of bodies.splice(0)) for (const l of leaksIn(b, secrets)) leaks.add(l);
    const submit = page.getByRole("button", { name: "Submit answers" });
    if (await submit.count()) {
      for (const l of leaksIn(await page.content(), secrets)) leaks.add(l);
      await Promise.all([page.waitForURL(/results/, { timeout: 45000 }), submit.click()]);
      return [...leaks];
    }
    await page.getByRole("button", { name: "Next" }).click();
  }
}

const browser = await chromium.launch(launchOptions());
const context = await newContext(browser, { width: 375 });
await logIn(context, process.env.QA_EMAIL, process.env.QA_PASSWORD);

for (let lesson = from; lesson <= (TEST ? from : to); lesson++) {
  const page = await context.newPage();
  const bodies = record(page);
  const quizUrl = TEST ? `${BASE}/standards/${STANDARD}/test` : `${BASE}/standards/${STANDARD}/lessons/${lesson}/quiz`;
  await page.goto(quizUrl, { waitUntil: "networkidle" });
  const start = page.getByRole("button", { name: /Start the quiz|Continue the quiz|Try again|Start the standard test|Continue the test|Try the test again/ });
  const alreadyOpen = !(await start.count()) && (await page.locator("fieldset legend").count()) > 0;
  if (!alreadyOpen && !(await start.count())) {
    ok(`${STANDARD} L${lesson}: quiz start button`, false, `landed on ${page.url().replace(BASE, "")}`);
    await page.close();
    continue;
  }
  if (!alreadyOpen) await Promise.all([page.waitForURL(/attempt=/, { timeout: 45000 }), start.first().click()]);
  const attemptUrl = page.url();
  const leaks = await answerAll(page, bodies, { wrong: FAIL_FIRST && lesson === from ? 5 : 0 });
  ok(`${STANDARD} L${lesson}: no answers before submitting`, leaks.length === 0, leaks.slice(0, 3).join("; "));
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
  const mains = await page.locator("main").evaluateAll((els) => els.map((e) => (e.checkVisibility() ? "visible" : "hidden")));
  ok(`${STANDARD} L${lesson}: one visible <main> on the results page`, mains.filter((m) => m === "visible").length === 1, mains.join(","));
  const resultsText = await page.locator("body").innerText();
  const passed = /passed|You passed|Well done/i.test(resultsText) && !/Not passed|Try again/i.test(resultsText.slice(0, 400));
  ok(`${STANDARD} L${lesson}: results page shows the score`, /%|\d+ of \d+/.test(resultsText), page.url().replace(BASE, ""));
  // The results page must show explanations now (after answering).
  ok(`${STANDARD} L${lesson}: explanations after submitting`, leaksIn(await page.content(), secrets).length > 0);

  // Reusing the submitted attempt: open it again and try to submit again.
  await page.goto(attemptUrl, { waitUntil: "networkidle" });
  const again = page.locator("fieldset legend");
  ok(`${STANDARD} L${lesson}: submitted attempt can't be answered again`, (await again.count()) === 0, page.url().replace(BASE, ""));
  results.push(`INFO | ${STANDARD} L${lesson}: ${passed ? "passed" : "not passed"} (${FAIL_FIRST && lesson === from ? "5 wrong on purpose" : "all right"})`);
  await page.close();
}

// A locked lesson: two beyond the last one attempted.
const locked = TEST ? null : await context.newPage();
if (locked) {
  await locked.goto(`${BASE}/standards/${STANDARD}/lessons/${to + 2}/quiz`, { waitUntil: "networkidle" });
  const lockedText = await locked.locator("body").innerText().catch(() => "");
  ok(`${STANDARD} L${to + 2}: locked lesson has no quiz`, !(await locked.getByRole("button", { name: /Start the quiz/ }).count()), lockedText.slice(0, 80).replace(/\s+/g, " "));
}
await browser.close();
console.log(results.join("\n"));
