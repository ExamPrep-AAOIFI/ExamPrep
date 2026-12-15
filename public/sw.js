/*
 * StudyHub service worker: push notifications, and offline reading.
 *
 * Registered as /sw.js?v=<build id> (lib/offline/sw-client.ts), so every new
 * build installs a fresh worker. What it keeps, only on the student's own
 * device:
 *   - PAGES: study pages (Home, Learn, a standard's pages and its lessons,
 *     with their Key points and Terms tabs) and the app's main screens
 *     (Practice, Challenge, Profile and its groups, Progress, Plan), so the
 *     app opens and looks the same offline. Network first; when offline (or
 *     the network takes too long) the saved copy is shown. Taps on anything
 *     that needs the internet get a small note instead (OfflineSupport).
 *   - STATIC: the app's built files (/_next/static/...: scripts, styles,
 *     fonts) that saved pages need. They never change (their names carry a
 *     hash), so they are served from the device first.
 * Quizzes, exams, challenges, admin and every API stay network only.
 * Nothing is ever sent to our servers by this file; caches stay on the
 * device and are cleared on sign-out (see clearOfflineData()).
 */

const PAGES = "studyhub-pages-v1";
const STATIC = "studyhub-static-v1";
const OFFLINE_URL = "/offline.html";
const NETWORK_TIMEOUT_MS = 4000;

/** Pages saved for offline reading (paths only; no query strings). */
const STUDY_PAGE =
  /^\/(?:|learn|standards\/[a-z0-9-]+(?:\/(?:key-points|terms)|\/lessons\/\d+(?:\/(?:key-points|terms))?)?)$/;

/** The app's main screens, saved as they are opened (never downloaded in bulk). */
const APP_PAGE =
  /^\/(?:practice|challenge|challenge\/more|profile|profile\/(?:learning|settings|support)|progress|plan)$/;

const isStudyPage = (url) =>
  url.origin === self.location.origin && url.search === "" && STUDY_PAGE.test(url.pathname);
const isSavedPage = (url) =>
  url.origin === self.location.origin &&
  url.search === "" &&
  (STUDY_PAGE.test(url.pathname) || APP_PAGE.test(url.pathname));
const isStatic = (url) =>
  url.origin === self.location.origin && url.pathname.startsWith("/_next/static/");

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC);
      await cache.add(new Request(OFFLINE_URL, { cache: "reload" })).catch(() => {});
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGES, STATIC]);
      for (const key of await caches.keys()) {
        if (key.startsWith("studyhub-") && !keep.has(key)) await caches.delete(key);
      }
      await self.clients.claim();
      // A new build: refresh saved pages so they point at the new files,
      // then drop built files no saved page needs any more.
      await refreshSavedPages();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (isStatic(url)) {
    event.respondWith(staticFirst(request));
    return;
  }
  if (request.mode === "navigate") {
    if (isSavedPage(url)) event.respondWith(networkFirst(event, request, url));
    else event.respondWith(fetch(request).catch(() => offlinePage()));
  }
  // Everything else (RSC requests, APIs, images): straight to the network.
});

async function staticFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone()).catch(() => {});
  return res;
}

async function networkFirst(event, request, url) {
  const cache = await caches.open(PAGES);
  const key = url.pathname;
  try {
    const res = await withTimeout(fetch(request), NETWORK_TIMEOUT_MS);
    if (res.ok && res.type === "basic" && !res.redirected) {
      const copy = res.clone();
      // Saved after the page is on screen, so it never slows the student down.
      event.waitUntil(savePage(cache, key, copy).catch(() => {}));
    }
    return res;
  } catch {
    const saved = await cache.match(key);
    return saved || offlinePage();
  }
}

async function offlinePage() {
  const cache = await caches.open(STATIC);
  return (await cache.match(OFFLINE_URL)) || new Response("You are offline.", { status: 503 });
}

/** Saves a page and the built files it loads. */
async function savePage(cache, key, res) {
  const html = await res.clone().text();
  await cache.put(
    key,
    new Response(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "X-StudyHub-Saved": new Date().toISOString() },
    }),
  );
  await saveAssets(html);
}

const ASSET = /\/_next\/static\/[^"'\s)\\]+/g;

async function saveAssets(html) {
  const cache = await caches.open(STATIC);
  const urls = [...new Set(html.match(ASSET) || [])];
  await Promise.all(
    urls.map(async (path) => {
      if (await cache.match(path)) return;
      try {
        const res = await fetch(path);
        if (res.ok) await cache.put(path, res);
      } catch {
        // Offline or gone: it will be fetched next time.
      }
    }),
  );
}

async function refreshSavedPages() {
  const cache = await caches.open(PAGES);
  const keys = await cache.keys();
  for (const req of keys) {
    const path = new URL(req.url).pathname;
    try {
      const res = await fetch(path, { credentials: "include", cache: "no-store" });
      if (res.ok && !res.redirected) await savePage(cache, path, res);
    } catch {
      return; // offline: keep what we have
    }
  }
  await pruneStatic();
}

/** Drops built files that no saved page uses (keeps the offline page). */
async function pruneStatic() {
  const pages = await caches.open(PAGES);
  const used = new Set([OFFLINE_URL]);
  for (const req of await pages.keys()) {
    const res = await pages.match(req);
    if (!res) continue;
    for (const path of (await res.text()).match(ASSET) || []) used.add(path);
  }
  const statics = await caches.open(STATIC);
  for (const req of await statics.keys()) {
    const path = new URL(req.url).pathname;
    if (!used.has(path)) await statics.delete(req);
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/*
 * Messages from the app (lib/offline/sw-client.ts):
 *   { type: "save", paths: [...] }   "Download for offline": saves each page
 *   { type: "remove", paths: [...] } removes them
 *   { type: "status", paths: [...] } which of them are saved
 *   { type: "clear" }                sign-out: forget every saved page
 * Each reply goes back on the message's port.
 */
self.addEventListener("message", (event) => {
  const data = event.data || {};
  const port = event.ports && event.ports[0];
  const reply = (value) => port && port.postMessage(value);
  const paths = Array.isArray(data.paths)
    ? data.paths.filter((p) => typeof p === "string" && isStudyPage(new URL(p, self.location.origin)))
    : [];
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES);
      if (data.type === "save") {
        let done = 0;
        let failed = 0;
        for (const path of paths) {
          try {
            const res = await fetch(path, { credentials: "include", cache: "no-store" });
            if (!res.ok || res.redirected) throw new Error(String(res.status));
            await savePage(cache, path, res);
          } catch {
            failed += 1;
          }
          done += 1;
          reply({ type: "progress", done, total: paths.length, failed });
        }
        reply({ type: "done", saved: done - failed, failed });
      } else if (data.type === "remove") {
        await Promise.all(paths.map((p) => cache.delete(p)));
        await pruneStatic();
        reply({ type: "done" });
      } else if (data.type === "status") {
        const saved = [];
        for (const p of paths) if (await cache.match(p)) saved.push(p);
        reply({ type: "status", saved });
      } else if (data.type === "clear") {
        await caches.delete(PAGES);
        reply({ type: "done" });
      }
    })(),
  );
});

// ---- Push notifications ------------------------------------------------------
// The server sends { title, body, url, tag }; tapping a notification opens
// (or focuses) that page, so a live invite opens straight into the lobby.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "StudyHub", body: event.data ? event.data.text() : "" };
  }
  const url = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/notifications";
  event.waitUntil(
    self.registration.showNotification(data.title || "StudyHub", {
      body: data.body || "",
      tag: data.tag || undefined,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/notifications", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (client.url === url && "focus" in client) return client.focus();
      }
      for (const client of windows) {
        if ("navigate" in client && new URL(client.url).origin === self.location.origin) {
          await client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
