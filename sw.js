const CACHE_NAME = 'wbhs-care-v222';
const ASSET_CACHE = 'wbhs-assets-v222';
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/wbhs-app-v154.css?v=220G',
  '/icon-192.png?v=133',
  '/icon-512.png',
  '/favicon.png?v=133',
  '/css/wbhs-theme-v200.css?v=219W',
  '/js/wbhs-mod-01.js?v=215O',
  '/js/wbhs-mod-02.js?v=215O',
  '/js/wbhs-mod-03.js?v=215O',
  '/js/wbhs-mod-04.js?v=215O',
  '/js/wbhs-mod-05.js?v=220G',
  '/js/wbhs-mod-06.js?v=215O',
  '/js/wbhs-mod-07.js?v=215O',
  '/js/wbhs-mod-08.js?v=220E',
  '/js/wbhs-mod-09.js?v=215O',
  '/js/wbhs-mod-10.js?v=220L',
  '/js/wbhs-mod-11.js?v=219D',
  '/js/wbhs-mod-12.js?v=220E',
  '/js/wbhs-mod-13.js?v=220G',
  '/js/wbhs-mod-14.js?v=215O',
  '/js/wbhs-mod-15.js?v=215O',
  '/js/wbhs-mod-16.js?v=220E',
  '/js/wbhs-mod-17.js?v=215O',
  '/js/wbhs-mod-18.js?v=215O',
  '/js/wbhs-mod-19.js?v=220I',
  '/js/wbhs-mod-20.js?v=220E',
  '/js/wbhs-mod-21.js?v=220G',
  '/css/wbhs-v201.css?v=220B',
  '/js/wbhs-v201.js?v=215O',
  '/css/wbhs-claim-assistant.css?v=215O',
  '/js/wbhs-claim-assistant.js?v=220F',
  '/js/wbhs-hoo-ddo.js?v=219W',
  '/css/wbhs-claim-scrutiny.css?v=219G',
  '/css/wbhs-estimator-v216.css?v=219K',
  '/js/wbhs-estimator-v216.js?v=220C',
  '/js/wbhs-claim-scrutiny.js?v=219G'
];
const ALL_ROUTES = new Set([
  '/',
  '/wbhs-hospitals/',
  '/wbhs-doctors/',
  '/wbhs-departments/',
  '/wbhs-rates/',
  '/wbhs-orders/',
  '/wbhs-forms/',
  '/wbhs-inadmissible/',
  '/wbhs-faq/',
  '/wbhs-support/',
  '/wbhs-about/',
  '/wbhs-contact/',
  '/wbhs-profile/',
  '/wbhs-ask-aty/',
  '/wbhs-claim-assistant/',
  '/wbhs-hoo-ddo/',
  '/wbhs-claim-scrutiny/',
  '/privacy.html',
  '/terms.html',
  '/privacy',
  '/terms'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(ASSET_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CACHE_NAME, ASSET_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isNavigationRequest(req, url) {
  return req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html');
}

function cleanRedirectedResponse(res) {
  if (!res || !res.redirected) return res;
  const headers = new Headers(res.headers);
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never intercept cross-origin APIs (Supabase, Auth, Edge Functions, Analytics, Apps Script)
  if (url.origin !== self.location.origin) return;

  // 1. HTML & route navigations: STRICT NETWORK-FIRST, strip redirected flag (fixes ERR_FAILED on CF 307 /terms.html -> /terms)
  if (isNavigationRequest(req, url)) {
    event.respondWith(
      fetch(req.url, { method: 'GET', credentials: 'same-origin', cache: 'no-store', redirect: 'follow' })
        .then((res) => {
          const safeRes = cleanRedirectedResponse(res);
          if (safeRes && safeRes.status === 200) {
            const copy = safeRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy)).catch(() => {});
          }
          return safeRes;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const exact = await cache.match(url.pathname);
          if (exact) return cleanRedirectedResponse(exact);
          const withSlash = !url.pathname.endsWith('/') ? await cache.match(url.pathname + '/') : null;
          if (withSlash) return cleanRedirectedResponse(withSlash);
          if (ALL_ROUTES.has(url.pathname) || ALL_ROUTES.has(url.pathname + '/')) {
            const home = await cache.match('/');
            if (home) return cleanRedirectedResponse(home);
          }
          return new Response(
            '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — WBHS Care</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;color:#1e293b"><h2>You appear to be offline</h2><p>Please reconnect to the internet to load this WBHS Care page.</p><button onclick="location.reload()" style="padding:10px 18px;border:0;border-radius:10px;background:#5b21b6;color:#fff;font-weight:700">Retry</button></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // 2. Static icons/manifest: Stale-while-revalidate
  if (/\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname) || url.pathname === '/manifest.json') {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const net = fetch(req).then((res) => {
          if (res && res.status === 200) cache.put(req, res.clone()).catch(() => {});
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // 3. All other same-origin files (JS/CSS/XML/TXT): Network-first with cache fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
