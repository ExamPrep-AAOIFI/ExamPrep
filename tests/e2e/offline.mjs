// Offline reading: save a standard with "Download for offline", go offline,
// and check that its lessons open from the saved copy while a quiz (network
// only) shows the offline page. Also checks the web app manifest and icons.
//   BASE_URL=… node tests/e2e/offline.mjs
import { BASE, chromium, launchOptions, newContext } from "./lib.mjs";

const results = [];
const ok = (name, pass, detail = "") => results.push(`${pass ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);
const browser = await chromium.launch(launchOptions());
const context = await newContext(browser, { width: 375 });
const page = await context.newPage();

const manifest = await (await context.request.get(`${BASE}/manifest.webmanifest`)).json().catch(() => null);
ok("manifest: name, start_url, standalone, icons", !!manifest?.name && !!manifest?.start_url && manifest?.display === "standalone" && (manifest?.icons?.length ?? 0) >= 2, manifest ? `${manifest.name}, ${manifest.icons?.length} icons` : "missing");
for (const icon of (manifest?.icons ?? []).slice(0, 3)) {
  const r = await context.request.get(new URL(icon.src, BASE).href);
  ok(`icon ${icon.src}`, r.ok() && /image/.test(r.headers()["content-type"] ?? ""), `${r.status()}`);
}

await page.goto(`${BASE}/standards/ss01`, { waitUntil: "networkidle" });
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload({ waitUntil: "networkidle" });
ok("service worker controls the page", await page.evaluate(() => !!navigator.serviceWorker.controller));
const download = page.getByRole("button", { name: /Download for offline/ });
if (await download.count()) {
  await download.first().click();
  await page.getByText(/Saved for offline|Ready offline|available offline|Saved/i).first().waitFor({ timeout: 90000 }).catch(() => {});
}
const status = await page.locator("main:visible").first().innerText();
ok("download for offline finishes", /saved|offline/i.test(status), (status.match(/[^.]*offline[^.]*/i)?.[0] ?? "").slice(0, 80));

await context.setOffline(true);
for (const path of ["/standards/ss01/lessons/1", "/standards/ss01/lessons/2", "/standards/ss01/key-points"]) {
  const r = await page.goto(BASE + path, { waitUntil: "domcontentloaded" }).catch((e) => e);
  const text = await page.locator("body").innerText().catch(() => "");
  ok(`offline: ${path} opens from the saved copy`, !(r instanceof Error) && text.length > 400 && !/You're offline|You are offline/i.test(text.slice(0, 300)), text.slice(0, 60).replace(/\s+/g, " "));
}
const q = await page.goto(`${BASE}/standards/ss01/lessons/1/quiz`, { waitUntil: "domcontentloaded" }).catch((e) => e);
const qText = await page.locator("body").innerText().catch(() => "");
ok("offline: a quiz shows the offline page", !(q instanceof Error) && /offline/i.test(qText), qText.slice(0, 80).replace(/\s+/g, " "));
await context.setOffline(false);
await browser.close();
console.log(results.join("\n"));
