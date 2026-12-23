// LRLink service worker — offline app shell.
// Rules: cache ONLY static shell assets. Never cache API responses
// (consignment data must never be served stale or lost silently).
// Mutations made offline are queued by the page in localStorage and
// replayed explicitly — the SW never drops or invents a write.
const CACHE = 'lrlink-shell-v2.0.0';
const SHELL = ['/', '/index.html', '/app.js', '/styles.css', '/manifest.webmanifest',
  '/offline.html', '/icons/icon-192.png', '/icons/icon-512.png',
  '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-32.png'];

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
  // Navigations: network-first, then cached shell, then offline page.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request)
      .then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/', copy)); return r; })
      .catch(async () => (await caches.match('/')) || caches.match('/offline.html')));
    return;
  }
  // Static shell: stale-while-revalidate.
  e.respondWith(caches.match(e.request).then((hit) => {
    const net = fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
