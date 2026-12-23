import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Store, filterConsignments, toCsv } from '../src/core.mjs';
import { createApp, VERSION } from '../src/server.mjs';

const pub = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

test('PWA manifest: installable, icons exist on disk', () => {
  const m = JSON.parse(pub('manifest.webmanifest'));
  assert.equal(m.short_name, 'LRLink');
  assert.equal(m.display, 'standalone');
  assert.ok(m.start_url && m.scope && m.theme_color && m.background_color);
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const icon of m.icons)
    assert.ok(existsSync(new URL(`../public${icon.src}`, import.meta.url)), icon.src);
  // PNG magic bytes
  const png = readFileSync(new URL('../public/icons/icon-512.png', import.meta.url));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('service worker: caches shell only, API network-only with explicit offline 503', () => {
  const sw = pub('sw.js');
  assert.match(sw, /lrlink-shell-v/);
  assert.match(sw, /\/app\.js/); assert.match(sw, /\/offline\.html/);
  assert.match(sw, /startsWith\('\/api\/'\)/);
  assert.match(sw, /status: 503/); // never fake a saved write
  assert.match(pub('offline.html'), /offline/i);
});

test('app shell: all views, install prompt + iOS instructions, offline queue', () => {
  const html = pub('index.html'), js = pub('app.js');
  for (const v of ['dashboard', 'consignments', 'create', 'tracking', 'pod', 'payments', 'customers', 'reports', 'settings'])
    assert.match(html, new RegExp(`view-${v}`), v);
  assert.match(html, /rel="manifest"/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /Add to Home Screen/); // iOS install instructions
  assert.match(js, /beforeinstallprompt/);
  assert.match(js, /lrlink-offline-queue/); // queue-safe writes
  assert.match(js, /serviceWorker.*register\('\/sw\.js'\)/s);
  assert.match(js, /navigator\.share/);     // share summary
  assert.match(js, /text\/csv/);            // CSV export
  assert.doesNotMatch(html + js, /Ambur|Tamil|Chennai/);
});

test('analytics, customers, filter/sort, CSV', () => {
  const s = new Store();
  const a = s.create({ lrNumber: 'LR-A', shipper: 'S', buyer: 'Acme', origin: 'Rotterdam', destination: 'Hamburg', amount: 1000, currency: 'EUR', paymentTermsDays: 7 });
  s.create({ lrNumber: 'LR-B', shipper: 'S', buyer: 'Acme', origin: 'London', destination: 'Paris', amount: 2000 });
  s.recordPod(a.id, { receiverName: 'Jo', receivedAt: '2026-12-01T00:00:00Z' });
  s.markPaid(a.id, { paidAt: '2026-12-06T00:00:00Z', reference: 'P1' });
  const an = s.analytics(new Date('2026-12-20T00:00:00Z'));
  assert.equal(an.invoiced, 3000); assert.equal(an.collected, 1000);
  assert.equal(an.avgDaysPodToPayment, 5); assert.equal(an.byStatus.delivered, 1);
  const cust = s.customers();
  assert.equal(cust[0].name, 'Acme'); assert.equal(cust[0].consignments, 2); assert.equal(cust[0].paid, 1000);
  assert.equal(filterConsignments(s.list(), { q: 'paris' }).length, 1);
  assert.equal(filterConsignments(s.list(), { payment: 'paid' })[0].lrNumber, 'LR-A');
  assert.equal(filterConsignments(s.list(), { sort: 'amount_desc' })[0].lrNumber, 'LR-B');
  const csv = toCsv(s.list());
  assert.match(csv, /"LR-A"/); assert.match(csv, /Payment state/);
  const sum = s.summary();
  assert.equal(sum.collectedAmount, 1000); assert.equal(sum.delivered, 1);
});

test('HTTP v2: health version, static PWA assets, analytics/customers/csv, seed, search', async () => {
  const srv = createApp({ dataFile: null });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const health = await (await fetch(base + '/api/health')).json();
    assert.deepEqual([health.ok, health.version, health.pwa], [true, VERSION, true]);
    assert.equal(VERSION, '2.0.0');
    const man = await fetch(base + '/manifest.webmanifest');
    assert.match(man.headers.get('content-type'), /manifest/);
    assert.equal((await man.json()).short_name, 'LRLink');
    const sw = await fetch(base + '/sw.js');
    assert.match(sw.headers.get('content-type'), /javascript/);
    assert.equal(sw.headers.get('service-worker-allowed'), '/');
    for (const p of ['/app.js', '/styles.css', '/offline.html', '/icons/icon-192.png', '/icons/apple-touch-icon.png'])
      assert.equal((await fetch(base + p)).status, 200, p);
    assert.equal((await fetch(base + '/icons/nope.png')).status, 404);
    const seed = await (await fetch(base + '/api/demo/seed', { method: 'POST' })).json();
    assert.equal(seed.seeded.length, 6);
    const all = await (await fetch(base + '/api/consignments')).json();
    assert.equal(all.summary.total, 6);
    assert.ok(all.summary.overdue >= 1 && all.summary.collectedAmount > 0);
    const found = await (await fetch(base + '/api/consignments?q=rotterdam&sort=amount_desc')).json();
    assert.equal(found.consignments.length, 1);
    const an = await (await fetch(base + '/api/analytics')).json();
    assert.ok(an.topRoutes.length >= 1 && an.collectionRate > 0);
    const cust = await (await fetch(base + '/api/customers')).json();
    assert.ok(cust.customers.length >= 3);
    const csvRes = await fetch(base + '/api/export.csv');
    assert.match(csvRes.headers.get('content-type'), /text\/csv/);
    assert.match(await csvRes.text(), /Harbor Retail Group/);
    // no local framing anywhere in served shell/seed
    assert.doesNotMatch(JSON.stringify(all), /Ambur|Chennai|Tamil/);
  } finally { srv.close(); }
});
