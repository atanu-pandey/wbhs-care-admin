/* WBHS Care Admin PWA Service Worker v14
 * Security rule: ONLY cache the static app shell.
 * NEVER cache Supabase API responses, auth tokens, CSV exports, or admin PDFs.
 */
const SHELL_CACHE = "wbhs-admin-shell-v14";
const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/app.css?v=14",
  "/app.js?v=14",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept cross-origin APIs (Supabase, Auth, Edge Functions, Storage, PDFs)
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so updates ship quickly, fallback to shell when offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("/index.html"))
    );
    return;
  }

  // Cache-first for static app shell assets
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && SHELL_ASSETS.includes(url.pathname + url.search)) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
