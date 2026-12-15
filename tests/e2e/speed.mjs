// Page speed on a slow phone: Chrome's "Slow 4G"-like network (1.6 Mbps
// down, 150 ms latency) and a 4x slower CPU. Reports time to first byte,
// first contentful paint, largest contentful paint and the JS sent.
//   BASE_URL=… node tests/e2e/speed.mjs
import { BASE, chromium, launchOptions, newContext } from "./lib.mjs";

const PAGES = ["/", "/welcome", "/learn", "/standards/ss01", "/standards/ss01/lessons/1", "/login"];
const browser = await chromium.launch(launchOptions());
const context = await newContext(browser, { width: 375, height: 812 });
console.log("page".padEnd(28), "TTFB  FCP   LCP   JS(kB)");
for (const path of PAGES) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.__lcp = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
    const js = performance.getEntriesByType("resource").filter((r) => r.initiatorType === "script" || r.name.endsWith(".js")).reduce((a, r) => a + (r.transferSize || 0), 0);
    return { ttfb: nav.responseStart, fcp, lcp: window.__lcp, js };
  });
  const s = (ms) => (ms / 1000).toFixed(1).padStart(4) + "s";
  console.log(path.padEnd(28), s(m.ttfb), s(m.fcp), s(m.lcp), String(Math.round(m.js / 1024)).padStart(6));
  await page.close();
}
await browser.close();
