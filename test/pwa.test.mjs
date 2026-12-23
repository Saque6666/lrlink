import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Store, filterConsignments, toCsv } from '../src/core.mjs';
import { createApp, VERSION, PAGES } from '../src/server.mjs';

const pub = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

// Every module route: path, expected title fragment, active nav key, page script.
const ROUTES = [
  ['/', 'Consignment, POD', null, 'landing.js'],
  ['/dashboard', 'Dashboard', 'dashboard', 'dashboard.js'],
  ['/consignments', 'Consignments', 'consignments', 'consignments.js'],
  ['/consignments/new', 'New consignment', 'new', 'consignment-new.js'],
  ['/consignments/some-id', 'Consignment detail', 'consignments', 'consignment-detail.js'],
  ['/tracking', 'Tracking', 'tracking', 'tracking.js'],
  ['/pod', 'Proof of delivery', 'pod', 'pod.js'],
  ['/payments', 'Payments / Receivables', 'payments', 'payments.js'],
  ['/customers', 'Customers', 'customers', 'customers.js'],
  ['/reports', 'Reports / Analytics', 'reports', 'reports.js'],
  ['/driver', 'Driver links', 'driver', 'driver.js'],
  ['/driver/some-token', 'Driver update', 'driver', 'driver-trip.js'],
  ['/d/some-token', 'Driver update', 'driver', 'driver-trip.js'], // legacy v2 link
  ['/settings', 'Settings', 'settings', 'settings.js'],
  ['/help', 'Help', 'help', 'help.js'],
  ['/offline', 'Offline', 'dashboard', null],
];

test('PWA manifest: installable, start_url /dashboard, module shortcuts, icons exist', () => {
  const m = JSON.parse(pub('manifest.webmanifest'));
  assert.equal(m.short_name, 'LRLink');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, '/dashboard');
  assert.ok(m.scope && m.theme_color && m.background_color);
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const icon of m.icons)
    assert.ok(existsSync(new URL(`../public${icon.src}`, import.meta.url)), icon.src);
  const shortcutUrls = m.shortcuts.map((s) => s.url);
  for (const u of ['/consignments/new', '/tracking', '/payments', '/reports'])
    assert.ok(shortcutUrls.includes(u), u);
  const png = readFileSync(new URL('../public/icons/icon-512.png', import.meta.url));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('service worker: precaches every page route, API network-only with explicit offline 503', () => {
  const sw = pub('sw.js');
  assert.match(sw, /lrlink-shell-v4.0.0/);
  for (const [route] of ROUTES.filter(([r]) => !r.includes('some-') && !r.startsWith('/d/')))
    assert.ok(sw.includes(`'${route}'`), `SW precaches ${route}`);
  assert.match(sw, /\/consignments\/_detail/); // generic detail shell for /consignments/:id offline
  assert.match(sw, /\/driver\/_trip/);         // generic driver shell for /driver/:token offline
  assert.match(sw, /\/js\/shared\.js/);
  assert.match(sw, /startsWith\('\/api\/'\)/);
  assert.match(sw, /status: 503/); // never fake a saved write
  assert.match(pub('pages/offline.html'), /offline/i);
});

test('multi-page structure: separate view + script file per module, shared layout', () => {
  for (const [path, def] of Object.entries(PAGES)) {
    assert.ok(existsSync(new URL(`../public/pages/${def.file}`, import.meta.url)), `${path} view ${def.file}`);
    if (def.script)
      assert.ok(existsSync(new URL(`../public/js/${def.script}`, import.meta.url)), `${path} script ${def.script}`);
  }
  const shared = pub('js/shared.js');
  assert.match(shared, /beforeinstallprompt/);
  assert.match(shared, /lrlink-offline-queue-v2/); // queue key preserved from v2
  assert.match(shared, /serviceWorker.*register\('\/sw\.js'\)/s);
  assert.match(shared, /navigator\.share/);        // share summary
  assert.match(pub('pages/settings.html'), /Add to Home Screen/); // iOS install instructions
  assert.match(pub('pages/settings.html'), /ephemeral/);          // /tmp storage caveat
  const allViews = Object.values(PAGES).map((d) => pub(`pages/${d.file}`)).join('');
  assert.doesNotMatch(allViews + shared, /Ambur|Tamil|Chennai/);
  // no single-page view switching left
  assert.doesNotMatch(allViews, /view-dashboard|data-nav="dashboard">/);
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

test('HTTP v3: every page route 200 with distinct title, active nav, own script', async () => {
  const srv = createApp({ dataFile: null });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const titles = new Set();
    for (const [route, titleFrag, active, script] of ROUTES) {
      const res = await fetch(base + route);
      assert.equal(res.status, 200, route);
      assert.match(res.headers.get('content-type'), /text\/html/, route);
      const body = await res.text();
      const title = body.match(/<title>([^<]+)<\/title>/)?.[1];
      assert.ok(title && title.includes(titleFrag), `${route} title ${title}`);
      titles.add(title);
      assert.match(body, /rel="manifest"/, route);
      assert.match(body, /\/js\/shared\.js/, `${route} loads shared.js`);
      if (script) assert.ok(body.includes(`/js/${script}`), `${route} loads ${script}`);
      if (active && !route.includes('some-token')) {
        // sidebar + bottom nav both mark the module active
        const hits = body.match(new RegExp(`data-nav="${active}" class="active"`, 'g')) || [];
        assert.ok(hits.length >= 1, `${route} active nav ${active}`);
        assert.match(body, /class="side"/, `${route} sidebar`);
        assert.match(body, /class="bottomnav"/, `${route} bottom nav`);
        assert.match(body, /aria-label="Breadcrumb"/, `${route} breadcrumbs`);
      }
      assert.doesNotMatch(body, /Ambur|Chennai|Tamil/, route);
    }
    // distinct titles per module (legacy /d/ shares the driver title)
    assert.ok(titles.size >= ROUTES.length - 1, [...titles].join(' | '));
    // legacy + canonicalisation redirects
    for (const [from, to] of [['/index.html', '/'], ['/offline.html', '/offline'], ['/dashboard/', '/dashboard']]) {
      const r = await fetch(base + from, { redirect: 'manual' });
      assert.equal(r.status, 301, from);
      assert.equal(r.headers.get('location'), to, from);
    }
    const nf = await fetch(base + '/no-such-module');
    assert.equal(nf.status, 404);
    assert.match(await nf.text(), /Page not found/);
    assert.equal((await fetch(base + '/api/nope')).status, 404);
  } finally { srv.close(); }
});

test('HTTP v3: health version, static assets, analytics/customers/csv, seed, search', async () => {
  const srv = createApp({ dataFile: null });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const health = await (await fetch(base + '/api/health')).json();
    assert.deepEqual([health.ok, health.version, health.pwa, health.architecture],
      [true, VERSION, true, 'multi-page']);
    assert.equal(VERSION, '4.0.0');
    assert.ok(health.routes.includes('/payments') && health.routes.includes('/consignments/:id'));
    const man = await fetch(base + '/manifest.webmanifest');
    assert.match(man.headers.get('content-type'), /manifest/);
    assert.equal((await man.json()).start_url, '/dashboard');
    const sw = await fetch(base + '/sw.js');
    assert.match(sw.headers.get('content-type'), /javascript/);
    assert.equal(sw.headers.get('service-worker-allowed'), '/');
    for (const p of ['/styles.css', '/js/shared.js', '/js/dashboard.js', '/js/payments.js',
      '/js/consignment-detail.js', '/js/driver-trip.js', '/app.js',
      '/icons/icon-192.png', '/icons/apple-touch-icon.png'])
      assert.equal((await fetch(base + p)).status, 200, p);
    assert.equal((await fetch(base + '/icons/nope.png')).status, 404);
    assert.equal((await fetch(base + '/js/../server.mjs')).status, 404);
    const seed = await (await fetch(base + '/api/demo/seed', { method: 'POST' })).json();
    assert.equal(seed.seeded.length, 6);
    const all = await (await fetch(base + '/api/consignments')).json();
    assert.equal(all.summary.total, 6);
    assert.ok(all.summary.overdue >= 1 && all.summary.collectedAmount > 0);
    const found = await (await fetch(base + '/api/consignments?q=rotterdam&sort=amount_desc')).json();
    assert.equal(found.consignments.length, 1);
    // detail page route for a real consignment
    const detail = await fetch(`${base}/consignments/${found.consignments[0].id}`);
    assert.equal(detail.status, 200);
    assert.match(await detail.text(), /consignment-detail\.js/);
    const an = await (await fetch(base + '/api/analytics')).json();
    assert.ok(an.topRoutes.length >= 1 && an.collectionRate > 0);
    const cust = await (await fetch(base + '/api/customers')).json();
    assert.ok(cust.customers.length >= 3);
    const csvRes = await fetch(base + '/api/export.csv');
    assert.match(csvRes.headers.get('content-type'), /text\/csv/);
    assert.match(await csvRes.text(), /Harbor Retail Group/);
    assert.doesNotMatch(JSON.stringify(all), /Ambur|Chennai|Tamil/);
  } finally { srv.close(); }
});
