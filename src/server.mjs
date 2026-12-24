// LRLink v4 server — zero deps, binds localhost by default.
// Multi-page application: each module is its own clean-URL route, its own
// view file (public/pages/*.html) and its own script (public/js/*.js),
// composed server-side into the shared layout (src/layout.mjs).
// Operator API: set LRLINK_TOKEN to require header `x-lrlink-token`.
// Driver link (/driver/:token, legacy /d/:token) is token-scoped to one
// trip, milestones only.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { Store, ValidationError, publicView, driverView, paymentState, ewayAlert, filterConsignments, toCsv, verifiedReceivable } from './core.mjs';
import { renderAll, waLink } from './templates.mjs';
import { renderAppPage, renderSitePage, VERSION } from './layout.mjs';

export { VERSION };
const here = dirname(fileURLToPath(import.meta.url));
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const body = (req) => new Promise((resolve, reject) => {
  let s = ''; req.on('data', (d) => { s += d; if (s.length > 1e6) reject(new ValidationError('body too large')); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(new ValidationError('invalid JSON')); } });
});
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const STATIC = new Set(['/app.js', '/styles.css', '/manifest.webmanifest', '/sw.js', '/logo.svg', '/favicon.svg',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-32.png']);
const isStatic = (p) => STATIC.has(p) || /^\/js\/[a-z][a-z-]*\.js$/.test(p)
  || /^\/screenshots\/[a-z0-9-]+\.png$/.test(p);
function serveStatic(res, p) {
  const file = join(here, '..', 'public', p);
  if (!existsSync(file)) return json(res, 404, { error: 'not found' });
  const headers = { 'content-type': MIME[extname(p)] || 'application/octet-stream' };
  // Service worker + manifest must revalidate so updates land; shell assets cached by SW.
  headers['cache-control'] = (p === '/sw.js' || p === '/manifest.webmanifest') ? 'no-cache' : 'public, max-age=3600';
  if (p === '/sw.js') headers['service-worker-allowed'] = '/';
  res.writeHead(200, headers); return res.end(readFileSync(file));
}
const view = (name) => readFileSync(join(here, '..', 'public', 'pages', name), 'utf8');
const html = (res, code, bodyHtml) => {
  res.writeHead(code, { 'content-type': MIME['.html'], 'cache-control': 'no-cache' });
  return res.end(bodyHtml);
};
const redirect = (res, to) => { res.writeHead(301, { location: to }); return res.end(); };

// Route map: path -> module page. `active` drives sidebar/bottom-nav state.
export const PAGES = {
  '/': { file: 'landing.html', script: 'landing.js', site: true, active: 'landing',
    title: 'Consignment, POD & Payment', description: 'Track consignments, capture proof of delivery, and get paid on time. Installable PWA for freight operators anywhere.' },
  '/dashboard': { file: 'dashboard.html', script: 'dashboard.js', active: 'dashboard',
    title: 'Dashboard', description: 'LRLink control tower: KPIs, pipeline, alerts and recent consignments.',
    breadcrumb: [{ label: 'Dashboard' }] },
  '/consignments': { file: 'consignments.html', script: 'consignments.js', active: 'consignments',
    title: 'Consignments', description: 'Search, filter, sort and export every consignment.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Consignments' }] },
  '/consignments/new': { file: 'consignment-new.html', script: 'consignment-new.js', active: 'new',
    title: 'New consignment', description: 'Create a consignment and get a no-app driver link.',
    breadcrumb: [{ label: 'Consignments', href: '/consignments' }, { label: 'New consignment' }] },
  '/tracking': { file: 'tracking.html', script: 'tracking.js', active: 'tracking',
    title: 'Tracking', description: 'Live milestone pipeline from driver links. Milestones only, never live GPS.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Tracking' }] },
  '/pod': { file: 'pod.html', script: 'pod.js', active: 'pod',
    title: 'Proof of delivery', description: 'Consignments awaiting POD; recording POD starts the payment clock.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Proof of delivery' }] },
  '/receivables': { file: 'receivables.html', script: 'receivables.js', active: 'receivables',
    title: 'Verified Receivables', description: 'Verified receivable score: invoice + POD + document consistency + buyer acceptance, routed to collect direct or finance-ready.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Verified Receivables' }] },
  '/payments': { file: 'payments.html', script: 'payments.js', active: 'payments',
    title: 'Payments / Receivables', description: 'Open receivables with aging, overdue first, printable statements.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Payments / Receivables' }] },
  '/customers': { file: 'customers.html', script: 'customers.js', active: 'customers',
    title: 'Customers', description: 'Invoiced, outstanding, overdue and paid per customer.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Customers' }] },
  '/reports': { file: 'reports.html', script: 'reports.js', active: 'reports',
    title: 'Reports / Analytics', description: 'Collection rate, POD-to-payment days, top routes and customers.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Reports / Analytics' }] },
  '/driver': { file: 'driver.html', script: 'driver.js', active: 'driver',
    title: 'Driver links', description: 'No-app, trip-limited milestone and POD links for drivers.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Driver links' }] },
  '/settings': { file: 'settings.html', script: 'settings.js', active: 'settings',
    title: 'Settings', description: 'Install LRLink, preferences, offline queue and storage notes.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Settings' }] },
  '/help': { file: 'help.html', script: 'help.js', active: 'help',
    title: 'Help', description: 'How LRLink works, module guide, offline behaviour and honest limits.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Help' }] },
  '/notifications': { file: 'notifications.html', script: 'notifications.js', active: 'notifications',
    title: 'Notifications', description: 'Overdue payments, due-soon receivables and transport-document expiry alerts.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Notifications' }] },
  '/profile': { file: 'profile.html', script: 'profile.js', active: 'profile',
    title: 'Profile', description: 'Your local LRLink operator profile. No account sign-in yet — stored on this device.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Profile' }] },
  '/about': { file: 'about.html', script: 'page.js', site: true, active: 'about',
    title: 'About', description: 'About LRLink: dispatch-to-payment for freight operators, built by Mohammed Saque N.' },
  '/contact': { file: 'contact.html', script: 'contact.js', site: true, active: 'contact',
    title: 'Contact', description: 'Contact LRLink via GitHub, or compose a message to copy and send.' },
  '/privacy': { file: 'privacy.html', script: 'page.js', site: true, active: 'privacy',
    title: 'Privacy policy', description: 'What LRLink stores, where it is stored, and what it never does.' },
  '/terms': { file: 'terms.html', script: 'page.js', site: true, active: 'terms',
    title: 'Terms of use', description: 'Terms for using LRLink, including honest limits on GPS, storage and messages.' },
  '/offline': { file: 'offline.html', script: null, active: 'dashboard',
    title: 'Offline', description: 'LRLink offline — queued updates sync on reconnect.',
    breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Offline' }] },
};
const DETAIL_PAGE = { file: 'consignment-detail.html', script: 'consignment-detail.js', active: 'consignments',
  title: 'Consignment detail', description: 'Consignment timeline, proof of delivery, payment state and driver link.',
  breadcrumb: [{ label: 'Consignments', href: '/consignments' }, { label: 'Consignment' }] };
const DRIVER_TRIP_PAGE = { file: 'driver-trip.html', script: 'driver-trip.js', active: 'driver', driverTrip: true,
  title: 'Driver update', description: 'Driver milestone and proof-of-delivery update. No app needed, milestones only.',
  breadcrumb: [{ label: 'Driver links', href: '/driver' }, { label: 'Driver update' }] };
function servePage(res, def, code = 200) {
  const body = view(def.file);
  return html(res, code, def.site ? renderSitePage({ ...def, body }) : renderAppPage({ ...def, body }));
}

export function createApp({ dataFile = process.env.LRLINK_DATA || (process.env.VERCEL ? '/tmp/lrlink-consignments.json' : join(here, '..', 'data', 'consignments.json')) } = {}) {
  let store = new Store();
  if (dataFile && existsSync(dataFile)) { try { store = Store.fromJSON(JSON.parse(readFileSync(dataFile, 'utf8'))); } catch { /* start fresh */ } }
  const save = () => { if (dataFile) try { writeFileSync(dataFile, JSON.stringify(store.toJSON(), null, 2)); } catch {} };
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const base = `${proto}://${req.headers.host || '127.0.0.1:8787'}`;

      // --- multi-page routes (clean URLs, one view file per module) ---
      if (req.method === 'GET') {
        if (p === '/index.html') return redirect(res, '/');
        if (p === '/offline.html') return redirect(res, '/offline');
        if (p.length > 1 && p.endsWith('/')) return redirect(res, p.slice(0, -1));
        if (PAGES[p]) return servePage(res, PAGES[p]);
        if (/^\/consignments\/[^/]+$/.test(p)) return servePage(res, DETAIL_PAGE);
        if (/^\/(driver|d)\/[^/]+$/.test(p)) return servePage(res, DRIVER_TRIP_PAGE);
        if (isStatic(p)) return serveStatic(res, p);
      }
      if (p === '/api/health') return json(res, 200, { ok: true, service: 'lrlink', version: VERSION,
        wedge: 'verified-receivable', features:['verified-receivable-score','document-check','buyer-acceptance','dispute','receivable-routing','audit-trail','backup-export'], pwa: true, architecture: 'multi-page',
        routes: [...Object.keys(PAGES), '/consignments/:id', '/driver/:token'] });

      const dm = p.match(/^\/api\/driver\/([^/]+)(\/milestone|\/pod)?$/);
      if (dm) {
        const token = decodeURIComponent(dm[1]);
        if (req.method === 'GET' && !dm[2]) return json(res, 200, driverView(store.byDriverToken(token)));
        const b = await body(req);
        if (req.method === 'POST' && dm[2] === '/milestone') { const c = store.milestone(token, b.status, { by: 'driver-link', note: b.note || null }, true); save(); return json(res, 200, driverView(c)); }
        if (req.method === 'POST' && dm[2] === '/pod') { const c = store.recordPod(token, b, true); save(); return json(res, 200, driverView(c)); }
      }

      if (process.env.LRLINK_TOKEN && req.headers['x-lrlink-token'] !== process.env.LRLINK_TOKEN)
        return json(res, 401, { error: 'missing/invalid x-lrlink-token' });

      if (p === '/api/consignments' && req.method === 'GET') {
        const rows = filterConsignments(store.list(), { q: url.searchParams.get('q') || '', status: url.searchParams.get('status') || '',
          payment: url.searchParams.get('payment') || '', sort: url.searchParams.get('sort') || 'newest' });
        return json(res, 200, { summary: store.summary(), consignments: rows.map((c) => publicView(c)) });
      }
      if (p === '/api/consignments' && req.method === 'POST') {
        const c = store.create(await body(req)); save();
        return json(res, 201, { ...publicView(c), driverLink: `${base}/driver/${c.driverToken}` });
      }
      if (p === '/api/receivables' && req.method === 'GET') return json(res, 200, store.receivables());
      if (p === '/api/backup' && req.method === 'GET') return json(res, 200, { service:'lrlink', version:VERSION, exportedAt:new Date().toISOString(), consignments:store.toJSON() });
      if (p === '/api/analytics' && req.method === 'GET') return json(res, 200, store.analytics());
      if (p === '/api/customers' && req.method === 'GET') return json(res, 200, { customers: store.customers() });
      if (p === '/api/export.csv' && req.method === 'GET') {
        const rows = filterConsignments(store.list(), { q: url.searchParams.get('q') || '', status: url.searchParams.get('status') || '',
          payment: url.searchParams.get('payment') || '', sort: url.searchParams.get('sort') || 'newest' });
        res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="lrlink-consignments.csv"', 'cache-control': 'no-store' });
        return res.end(toCsv(rows));
      }
      if (p === '/api/alerts' && req.method === 'GET')
        return json(res, 200, { documents: store.summary().ewayAlerts, eway: store.summary().ewayAlerts,
          payments: store.list().map((c) => ({ lrNumber: c.lrNumber, ...paymentState(c) })).filter((x) => ['overdue', 'due_soon'].includes(x.state)) });
      if (p === '/api/demo/seed' && req.method === 'POST') {
        const now = Date.now(), D = 86400000, tag = now % 100000;
        const mk = (o) => store.create({ currency: 'USD', ...o });
        const a = mk({ lrNumber: `LR-${tag}-A`, invoiceNumber: 'INV-1042', shipper: 'Northgate Manufacturing', buyer: 'Harbor Retail Group', buyerPhone: '+14155550142', transporter: 'Atlas Freight', driverName: 'Alex Morgan', driverPhone: '+14155550143', vehicleNumber: 'TRK-4821', origin: 'Rotterdam', destination: 'Hamburg', goods: 'Machine parts, 40 cartons', amount: 18400, paymentTermsDays: 15, priority: 'express', packages: 40, weightKg: 820, ewayBill: { number: 'DOC-8841', distanceKm: 460 } });
        store.milestone(a.id, 'in_transit');
        const b = mk({ lrNumber: `LR-${tag}-B`, invoiceNumber: 'INV-1031', shipper: 'Northgate Manufacturing', buyer: 'Summit Distribution', origin: 'Singapore', destination: 'Kuala Lumpur', goods: 'Consumer electronics', amount: 9200, paymentTermsDays: 7 });
        store.recordPod(b.id, { receiverName: 'Jordan Lee', receivedAt: new Date(now - 10 * D).toISOString(), photoRef: 'pod-photo.jpg' }); store.setDocumentCheck(b.id,{score:55,errors:3,warnings:1}); // overdue + fix documents
        const c = mk({ lrNumber: `LR-${tag}-C`, invoiceNumber: 'INV-1050', shipper: 'BluePeak Foods', buyer: 'Harbor Retail Group', origin: 'Chicago', destination: 'Toronto', goods: 'Packaged foods, 120 cases', amount: 12650, paymentTermsDays: 14 });
        store.recordPod(c.id, { receiverName: 'Sam Patel', receivedAt: new Date(now - 12 * D).toISOString(), photoRef:'pod-c.jpg' }); store.setDocumentCheck(c.id,{score:100,errors:0,warnings:0}); store.buyerAccept(c.id,{acceptedBy:'Harbor Retail Group'}); // finance-ready verified receivable
        const d = mk({ lrNumber: `LR-${tag}-D`, invoiceNumber: 'INV-0998', shipper: 'BluePeak Foods', buyer: 'Summit Distribution', origin: 'Dubai', destination: 'Riyadh', goods: 'Textiles', amount: 7400, paymentTermsDays: 10 });
        store.recordPod(d.id, { receiverName: 'Riley Chen', receivedAt: new Date(now - 20 * D).toISOString() });
        store.markPaid(d.id, { reference: 'PAY-DEMO-001', paidAt: new Date(now - 12 * D).toISOString() });
        const e = mk({ lrNumber: `LR-${tag}-E`, invoiceNumber: 'INV-1061', shipper: 'Northgate Manufacturing', buyer: 'Metro Wholesale', origin: 'Sydney', destination: 'Melbourne', goods: 'Furniture, flat-pack', amount: 21300, paymentTermsDays: 21, priority: 'critical', ewayBill: { number: 'DOC-9102', expiresAt: new Date(now + 5 * 3600000).toISOString() } });
        store.milestone(e.id, 'out_for_delivery');
        const f = mk({ lrNumber: `LR-${tag}-F`, invoiceNumber: 'INV-1064', shipper: 'BluePeak Foods', buyer: 'Metro Wholesale', origin: 'London', destination: 'Paris', goods: 'Apparel, 60 cartons', amount: 15800, paymentTermsDays: 15 });
        save();
        return json(res, 201, { seeded: [a, b, c, d, e, f].map((x) => x.lrNumber), note: 'Sample data only.' });
      }
      const m = p.match(/^\/api\/consignments\/([^/]+)(\/milestone|\/pod|\/paid|\/messages|\/receivable|\/document-check|\/buyer-accept|\/dispute)?$/);
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (req.method === 'GET' && !m[2]) { const c = store.get(id); return json(res, 200, { ...publicView(c), driverLink: `${base}/driver/${c.driverToken}` }); }
        if (req.method === 'GET' && m[2] === '/messages') {
          const c = store.get(id); const ps = paymentState(c); const ea = ewayAlert(c);
          const msgs = renderAll(c, { driverLinkUrl: `${base}/driver/${c.driverToken}`, daysOverdue: ps.daysOverdue, hoursLeft: ea?.hoursLeft ?? 24 });
          return json(res, 200, { lrNumber: c.lrNumber, messages: msgs,
            waLinks: { driver: waLink(c.driverPhone, msgs.driverLink.en), buyerPayment: waLink(c.buyerPhone, msgs.paymentReminder.en) },
            note: 'Operator sends manually to opted-in parties only. LRLink does not auto-send messages.' });
        }
        if (req.method === 'GET' && m[2] === '/receivable') { const c = store.get(id); return json(res, 200, { lrNumber:c.lrNumber, verified:verifiedReceivable(c) }); }
        const b = await body(req);
        if (req.method === 'POST' && m[2] === '/document-check') { const c = store.setDocumentCheck(id, b); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/buyer-accept') { const c = store.buyerAccept(id, b); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/dispute') { const c = store.setDispute(id, b); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/milestone') { const c = store.milestone(id, b.status, { note: b.note || null }); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/pod') { const c = store.recordPod(id, b); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/paid') { const c = store.markPaid(id, b); save(); return json(res, 200, publicView(c)); }
      }
      if (req.method === 'GET' && !p.startsWith('/api/'))
        return servePage(res, { file: 'not-found.html', script: null, active: 'dashboard',
          title: 'Page not found', description: 'That LRLink module does not exist.',
          breadcrumb: [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Not found' }] }, 404);
      return json(res, 404, { error: 'not found' });
    } catch (e) {
      return json(res, e instanceof ValidationError ? 400 : 500, { error: e.message });
    }
  });
}

const server = createApp();
export default server;

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8787);
  server.listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log(`LRLink v${VERSION} → http://127.0.0.1:${port}  (POD-to-payment PWA; driver link = milestones only, no live GPS)`));
}
