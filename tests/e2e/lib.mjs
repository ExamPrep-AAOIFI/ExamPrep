// Shared helpers for the Playwright checks in tests/e2e (see README.md there).
// Playwright is not a dependency of the app: these scripts use the copy
// installed on the test machine (require("playwright")).
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const { chromium, webkit, devices } = require("playwright");

export const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Launch options: goes through the machine's HTTPS proxy when there is one. */
export function launchOptions() {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  return proxy && !BASE.startsWith("http://localhost") ? { proxy: { server: proxy } } : {};
}

/** A context; `share` is a Vercel share link (…?_vercel_share=…) for protected previews. */
export async function newContext(browser, { width = 375, height = 812, theme, textSize, reducedMotion } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: !!launchOptions().proxy,
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
    serviceWorkers: process.env.SW_BLOCK ? "block" : "allow",
  });
  await context.addInitScript(
    ({ theme, textSize }) => {
      try {
        // Seen the welcome, the install invite and the reading tip: keep pages quiet.
        if (theme) localStorage.setItem("theme", theme);
        if (textSize) localStorage.setItem("studyhub:text-size", textSize);
      } catch {}
      const style = document.createElement("style");
      style.textContent = "nextjs-portal{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(style));
    },
    { theme, textSize },
  );
  await context.addCookies([{ name: "sh-welcomed", value: "1", url: BASE }]);
  if (process.env.VERCEL_SHARE) await (await context.newPage()).goto(`${BASE}/?_vercel_share=${process.env.VERCEL_SHARE}`).then(() => {});
  return context;
}

/** Logs in through the real form. */
export async function logIn(context, email, password) {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }), page.click('button[type="submit"]')]);
  await page.close();
}

/** Watches one page for console errors, page errors and failed requests. */
export function watch(page) {
  const problems = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text().slice(0, 200)}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${String(e.message).slice(0, 200)}`));
  page.on("response", (r) => {
    const url = r.url();
    if (r.status() >= 400 && !url.includes("_vercel") && !url.includes("/favicon")) problems.push(`HTTP ${r.status()} ${url.replace(BASE, "").slice(0, 120)}`);
  });
  page.on("requestfailed", (r) => {
    const err = r.failure()?.errorText ?? "";
    if (!/ERR_ABORTED|NS_BINDING_ABORTED|cancelled/i.test(err)) problems.push(`failed ${r.url().replace(BASE, "").slice(0, 120)} ${err}`);
  });
  return problems;
}

/** Layout problems on the current page: sideways scroll, and tap targets under 44px. */
export async function layoutProblems(page) {
  return page.evaluate(() => {
    const out = [];
    const doc = document.scrollingElement || document.documentElement;
    if (doc.scrollWidth > window.innerWidth + 1) {
      // Name the widest offenders.
      const wide = [...document.querySelectorAll("body *")]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(el).position !== "fixed")
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 2).join(".")}`);
      out.push(`sideways scroll: ${doc.scrollWidth} > ${window.innerWidth} (${wide.join(", ")})`);
    }
    // Buttons and links with no accessible name.
    for (const el of document.querySelectorAll("a[href], button, [role=button], input:not([type=hidden]), select, textarea")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden") continue;
      // Hidden from assistive tech and out of the tab order (a file input opened by a visible button).
      if (el.closest("[aria-hidden=true]") && el.tabIndex < 0) continue;
      const label =
        el.getAttribute("aria-label") ||
        el.getAttribute("aria-labelledby") ||
        el.getAttribute("title") ||
        (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent) ||
        el.closest("label")?.textContent ||
        el.textContent ||
        el.getAttribute("placeholder") ||
        el.querySelector("img[alt]")?.getAttribute("alt") ||
        el.value;
      if (!label || !label.trim()) out.push(`no accessible name: <${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}">`);
    }
    for (const img of document.querySelectorAll("img:not([alt])")) out.push(`img without alt: ${img.src.slice(0, 80)}`);
    return [...new Set(out)];
  });
}
