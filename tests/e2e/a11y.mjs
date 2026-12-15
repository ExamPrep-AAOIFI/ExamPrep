// Accessibility basics on the main screens at 375px:
// - Tab reaches the controls and each focused one shows a visible focus ring;
// - Escape closes an open sheet or dialog (the "i" info buttons);
// - buttons and links (not inline text links) are at least 44px tall;
// - Extra large text: no sideways scrolling.
//   BASE_URL=… [QA_EMAIL=… QA_PASSWORD=…] node tests/e2e/a11y.mjs
import { BASE, chromium, launchOptions, logIn, newContext } from "./lib.mjs";

const signedIn = !!process.env.QA_EMAIL;
const PAGES = signedIn
  ? ["/", "/learn", "/practice", "/challenge", "/profile", "/profile/settings", "/progress", "/standards/ss01"]
  : ["/", "/login", "/signup", "/learn", "/standards/ss01", "/standards/ss01/lessons/1"];
const results = [];
const ok = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);

const browser = await chromium.launch(launchOptions());
for (const textSize of [undefined, "xl"]) {
  const context = await newContext(browser, { width: 375, textSize });
  if (signedIn) await logIn(context, process.env.QA_EMAIL, process.env.QA_PASSWORD);
  const page = await context.newPage();
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    const label = `${path}${textSize ? " (XL text)" : ""}`;
    const wide = await page.evaluate(() => (document.scrollingElement || document.documentElement).scrollWidth - window.innerWidth);
    ok(`${label}: no sideways scroll`, wide <= 1, `${wide}px`);
    if (textSize) continue;

    // Small tap targets: buttons and standalone links under 44px tall.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("button, a[href], [role=button], input:not([type=hidden]), select")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") return false;
          if (el.closest("[aria-hidden=true]") && el.tabIndex < 0) return false;
          // Inline links inside running text are exempt (WCAG 2.5.8).
          if (el.tagName === "A" && el.closest("p, li") && getComputedStyle(el).display === "inline") return false;
          if (el.matches("input[type=checkbox], input[type=radio]") && el.closest("label")) return false;
          return r.height < 43.5 && r.width < 43.5 ? true : r.height < 43.5 && el.tagName !== "A";
        })
        .slice(0, 4)
        .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}" ${Math.round(el.getBoundingClientRect().height)}px`),
    );
    ok(`${label}: tap targets at least 44px`, small.length === 0, small.join("; "));

    // Keyboard: the first 12 tab stops each show a focus indicator.
    await page.locator("body").click({ position: { x: 1, y: 1 } }).catch(() => {});
    const noRing = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || /rgb|oklch|color/.test(s.boxShadow) && s.boxShadow !== "none";
        return { ring, what: `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 20)}"` };
      });
      if (info && !info.ring) noRing.push(info.what);
    }
    ok(`${label}: focus is visible`, noRing.length === 0, noRing.slice(0, 3).join("; "));

    // Escape closes a sheet opened from an "i" button.
    const info = page.getByRole("button", { name: /^(About|What|Why|How|Info|More about)/i }).first();
    if (await info.count()) {
      await info.click();
      const dialog = page.getByRole("dialog");
      if (await dialog.count()) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(500);
        ok(`${label}: Escape closes the sheet`, (await page.getByRole("dialog").count()) === 0);
      }
    }
  }
  await context.close();
}
await browser.close();
console.log(results.filter((r) => r.startsWith("FAIL")).join("\n") || "all pass");
console.log(`${results.filter((r) => r.startsWith("PASS")).length} of ${results.length} checks pass`);
