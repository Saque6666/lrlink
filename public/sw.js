// LRLink v4.1 service worker — offline multi-page app shell.
// Rules: cache ONLY page shells + static assets. Never cache API
// responses (consignment data must never be served stale or lost
// silently). Mutations made offline are queued by the page in
// localStorage and replayed explicitly — the SW never drops or
// invents a write.
const CACHE = 'lrlink-shell-v4.2.0';
// Every module route is precached so each page opens offline.
// '/consignments/_detail' is the generic detail shell: served for any
// /consignments/:id navigation while offline (the page script reads
// the real id from the URL). '/driver/_trip' likewise shells /driver/:token.
const SHELL = [
  '/', '/dashboard', '/consignments', '/consignments/new', '/consignments/_detail',
  '/tracking', '/pod', '/receivables', '/payments', '/customers', '/reports', '/driver', '/driver/_trip',
  '/settings', '/help', '/offline', '/notifications', '/profile',
  '/about', '/contact', '/privacy', '/terms',
  '/styles.css', '/manifest.webmanifest', '/logo.svg', '/favicon.svg',
  '/js/install-core.js', '/js/shared.js', '/js/landing.js', '/js/dashboard.js', '/js/consignments.js',
  '/js/consignment-new.js', '/js/consignment-detail.js', '/js/tracking.js',
  '/js/pod.js', '/js/receivables.js', '/js/payments.js', '/js/customers.js', '/js/reports.js',
  '/js/driver.js', '/js/driver-trip.js', '/js/settings.js', '/js/help.js',
  '/js/notifications.js', '/js/profile.js', '/js/contact.js', '/js/page.js',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png', '/icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  // Page asks SW to nudge clients when connectivity returns.
  if (e.data === 'QUEUE_SYNC') e.waitUntil(self.clients.matchAll().then((cs) =>
    cs.forEach((c) => c.postMessage('TRY_SYNC_QUEUE'))));
});
self.addEventListener('sync', (e) => {
  if (e.tag === 'lrlink-queue') e.waitUntil(self.clients.matchAll().then((cs) =>
    cs.forEach((c) => c.postMessage('TRY_SYNC_QUEUE'))));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // API: network only. Offline => explicit 503 JSON so the page queues
  // the mutation visibly instead of pretending it saved.
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(fetch(e.request).catch(() => new Response(
      JSON.stringify({ error: 'offline', queued: e.request.method !== 'GET' }),
      { status: 503, headers: { 'content-type': 'application/json' } })));
    return;
  }
  if (e.request.method !== 'GET') return;
  // Navigations: network-first (fresh page + data), cache each route
  // under its own path; offline, serve that route's shell, the generic
  // detail/driver shell for dynamic routes, else the offline page.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request)
      .then((r) => {
        if (r.ok) { const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname, copy)); }
        return r;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(url.pathname)) ||
          (/^\/consignments\/[^/]+$/.test(url.pathname) && await cache.match('/consignments/_detail')) ||
          (/^\/(driver|d)\/[^/]+$/.test(url.pathname) && await cache.match('/driver/_trip')) ||
          cache.match('/offline');
      }));
    return;
  }
  // Static shell assets: stale-while-revalidate.
  e.respondWith(caches.match(e.request).then((hit) => {
    const net = fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
