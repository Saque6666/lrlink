// LRLink concierge server — zero deps, binds localhost by default.
// Operator API: set LRLINK_TOKEN to require header `x-lrlink-token`.
// Driver link (/d/:token) is token-scoped to one trip, milestones only.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Store, ValidationError, publicView, driverView, paymentState, ewayAlert } from './core.mjs';
import { renderAll, waLink } from './templates.mjs';

const here = dirname(fileURLToPath(import.meta.url));

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
const body = (req) => new Promise((resolve, reject) => {
  let s = ''; req.on('data', (d) => { s += d; if (s.length > 1e6) reject(new ValidationError('body too large')); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(new ValidationError('invalid JSON')); } });
});
const page = (name) => readFileSync(join(here, '..', 'public', name), 'utf8');

export function createApp({ dataFile = process.env.LRLINK_DATA || (process.env.VERCEL ? '/tmp/lrlink-consignments.json' : join(here, '..', 'data', 'consignments.json')) } = {}) {
  let store = new Store();
  if (dataFile && existsSync(dataFile)) { try { store = Store.fromJSON(JSON.parse(readFileSync(dataFile, 'utf8'))); } catch { /* start fresh, never crash pilot */ } }
  const save = () => { if (dataFile) try { writeFileSync(dataFile, JSON.stringify(store.toJSON(), null, 2)); } catch {} };
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      const base = `http://${req.headers.host || '127.0.0.1:8787'}`;

      if (p === '/' && req.method === 'GET') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(page('index.html')); }
      if (p.startsWith('/d/') && req.method === 'GET') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(page('driver.html')); }
      if (p === '/api/health') return json(res, 200, { ok: true, service: 'lrlink', wedge: 'POD-to-payment' });

      // Driver-link API (token = credential for this one trip)
      const dm = p.match(/^\/api\/driver\/([^/]+)(\/milestone|\/pod)?$/);
      if (dm) {
        const token = decodeURIComponent(dm[1]);
        if (req.method === 'GET' && !dm[2]) return json(res, 200, driverView(store.byDriverToken(token)));
        const b = await body(req);
        if (req.method === 'POST' && dm[2] === '/milestone') { const c = store.milestone(token, b.status, { by: 'driver-link', note: b.note || null }, true); save(); return json(res, 200, driverView(c)); }
        if (req.method === 'POST' && dm[2] === '/pod') { const c = store.recordPod(token, b, true); save(); return json(res, 200, driverView(c)); }
      }

      // Operator API
      if (process.env.LRLINK_TOKEN && req.headers['x-lrlink-token'] !== process.env.LRLINK_TOKEN)
        return json(res, 401, { error: 'missing/invalid x-lrlink-token' });

      if (p === '/api/consignments' && req.method === 'GET')
        return json(res, 200, { summary: store.summary(), consignments: store.list().map((c) => publicView(c)) });
      if (p === '/api/consignments' && req.method === 'POST') {
        const c = store.create(await body(req)); save();
        return json(res, 201, { ...publicView(c), driverLink: `${base}/d/${c.driverToken}` });
      }
      if (p === '/api/alerts' && req.method === 'GET')
        return json(res, 200, { eway: store.summary().ewayAlerts,
          payments: store.list().map((c) => ({ lrNumber: c.lrNumber, ...paymentState(c) })).filter((x) => ['overdue', 'due_soon'].includes(x.state)) });
      if (p === '/api/demo/seed' && req.method === 'POST') {
        const now = Date.now();
        const a = store.create({ lrNumber: `DEMO-${now % 100000}`, invoiceNumber: 'INV-1042', shipper: 'Ambur Leather Co (demo)', buyer: 'Chennai Footwear Buyer (demo)', buyerPhone: '9876543210', transporter: 'Demo Transport', driverName: 'Murugan', driverPhone: '9876543211', vehicleNumber: 'TN23 AB 1234', origin: 'Ambur', destination: 'Chennai', goods: 'Shoe uppers, 40 cartons', amount: 185000, paymentTermsDays: 15, ewayBill: { number: 'EWB-DEMO-1', distanceKm: 180 } });
        store.milestone(a.id, 'dispatched');
        const b = store.create({ lrNumber: `DEMO-POD-${now % 100000}`, invoiceNumber: 'INV-1031', shipper: 'Ambur Leather Co (demo)', buyer: 'Vellore Distributor (demo)', origin: 'Ambur', destination: 'Vellore', goods: 'Finished leather', amount: 92000, paymentTermsDays: 7 });
        store.recordPod(b.id, { receiverName: 'R. Kumar (demo)', receivedAt: new Date(now - 10 * 86400000).toISOString(), photoRef: 'whatsapp-pod-demo.jpg' });
        save();
        return json(res, 201, { seeded: [a.lrNumber, b.lrNumber], note: 'Demo data only — delete data/consignments.json to reset.' });
      }
      const m = p.match(/^\/api\/consignments\/([^/]+)(\/milestone|\/pod|\/paid|\/messages)?$/);
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (req.method === 'GET' && !m[2]) { const c = store.get(id); return json(res, 200, { ...publicView(c), driverLink: `${base}/d/${c.driverToken}` }); }
        if (req.method === 'GET' && m[2] === '/messages') {
          const c = store.get(id); const ps = paymentState(c); const ea = ewayAlert(c);
          const msgs = renderAll(c, { driverLinkUrl: `${base}/d/${c.driverToken}`, daysOverdue: ps.daysOverdue, hoursLeft: ea?.hoursLeft ?? 24 });
          return json(res, 200, { lrNumber: c.lrNumber, messages: msgs,
            waLinks: { driver: waLink(c.driverPhone, msgs.driverLink.ta), buyerPayment: waLink(c.buyerPhone, msgs.paymentReminder.ta) },
            note: 'Operator sends manually to opted-in parties only. LRLink does not auto-send WhatsApp messages.' });
        }
        const b = await body(req);
        if (req.method === 'POST' && m[2] === '/milestone') { const c = store.milestone(id, b.status, { note: b.note || null }); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/pod') { const c = store.recordPod(id, b); save(); return json(res, 200, publicView(c)); }
        if (req.method === 'POST' && m[2] === '/paid') { const c = store.markPaid(id, b); save(); return json(res, 200, publicView(c)); }
      }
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
    console.log(`LRLink concierge MVP → http://127.0.0.1:${port}  (wedge: POD-to-payment; driver link = milestones only, no live GPS)`));
}
