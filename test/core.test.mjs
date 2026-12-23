import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, paymentState, ewayAlert, ewayExpiryFromDistance, publicView, driverView } from '../src/core.mjs';
import { templates, waLink } from '../src/templates.mjs';
import { createApp } from '../src/server.mjs';

const base = { lrNumber: 'LR-1', shipper: 'S', buyer: 'B', origin: 'Rotterdam', destination: 'Hamburg', amount: 100000, paymentTermsDays: 15 };

test('create consignment/LR + validation + duplicate open LR rejected', () => {
  const s = new Store(); const c = s.create(base);
  assert.equal(c.status, 'created'); assert.ok(c.driverToken.length >= 20);
  assert.throws(() => s.create(base), /already exists/);
  assert.throws(() => s.create({ ...base, lrNumber: 'LR-2', buyer: '' }), /buyer is required/);
  assert.throws(() => s.create({ ...base, lrNumber: 'LR-3', amount: -1 }), /amount/);
});

test('driver no-app link: milestone forward only, token-scoped, no amount leaked', () => {
  const s = new Store(); const c = s.create(base);
  s.milestone(c.driverToken, 'dispatched', { by: 'driver-link' }, true);
  s.milestone(c.driverToken, 'in_transit', {}, true);
  assert.throws(() => s.milestone(c.driverToken, 'dispatched', {}, true), /backwards/);
  assert.throws(() => s.byDriverToken('wrong'), /invalid/);
  const dv = driverView(c); assert.equal(dv.amount, undefined); assert.equal(dv.status, 'in_transit');
  assert.equal(publicView(c).driverToken, undefined);
});

test('POD record starts payment clock (wedge) + overdue/aging + mark paid', () => {
  const s = new Store(); const c = s.create(base);
  assert.equal(paymentState(c).state, 'awaiting_pod');
  assert.throws(() => s.markPaid(c.id), /before POD/);
  s.recordPod(c.id, { receiverName: 'Kumar', receivedAt: '2026-12-01T10:00:00Z', photoRef: 'pod.jpg' });
  assert.equal(c.status, 'delivered');
  assert.equal(c.payment.dueDate.slice(0, 10), '2026-12-16'); // POD + 15d
  assert.throws(() => s.recordPod(c.id, { receiverName: 'X' }), /already recorded/);
  const now = new Date('2026-12-20T10:00:00Z');
  assert.deepEqual([paymentState(c, now).state, paymentState(c, now).daysOverdue], ['overdue', 4]);
  const sum = s.summary(now);
  assert.equal(sum.overdueAmount, 100000); assert.equal(sum.aging['1-7d'], 100000); assert.equal(sum.outstandingAmount, 100000);
  s.markPaid(c.id, { reference: 'UTR-DEMO' });
  assert.equal(paymentState(c, now).state, 'paid'); assert.equal(s.summary(now).outstandingAmount, 0);
});

test('e-way expiry: estimate, warning/critical/expired, silent after delivery', () => {
  assert.equal(ewayExpiryFromDistance('2026-12-24T00:00:00Z', 180).slice(0, 10), '2026-12-25');
  assert.equal(ewayExpiryFromDistance('2026-12-24T00:00:00Z', 450).slice(0, 10), '2026-12-27');
  const s = new Store();
  const c = s.create({ ...base, ewayBill: { number: 'EWB1', expiresAt: '2026-12-25T00:00:00Z' } });
  assert.equal(ewayAlert(c, new Date('2026-12-23T00:00:00Z')).level, 'ok');
  assert.equal(ewayAlert(c, new Date('2026-12-24T12:00:00Z')).level, 'warning');
  assert.equal(ewayAlert(c, new Date('2026-12-24T20:00:00Z')).level, 'critical');
  assert.equal(ewayAlert(c, new Date('2026-12-26T00:00:00Z')).level, 'expired');
  s.recordPod(c.id, { receiverName: 'K' });
  assert.equal(ewayAlert(c, new Date('2026-12-26T00:00:00Z')), null);
});

test('message templates: international, no GPS promise, wa.me encoding', () => {
  const s = new Store(); const c = s.create({ ...base, driverName: 'Alex', vehicleNumber: 'TRK-1', currency: 'EUR' });
  const d = templates.driverLink(c, 'https://example.test/d/x');
  assert.match(d.en, /Hello Alex/); assert.match(d.en, /LR-1/); assert.match(d.en, /no live GPS/i);
  s.recordPod(c.id, { receiverName: 'Jordan', receivedAt: '2026-12-01T10:00:00Z' });
  const r = templates.paymentReminder(c, 4);
  assert.match(r.en, /overdue/); assert.match(r.en, /€100,000/);
  assert.match(templates.ewayExpiry({ ...c, ewayBill: { number: 'E1', expiresAt: '2026-12-25T00:00:00Z' } }, 5).en, /Transport document/);
  assert.equal(waLink('+1 415 555 0142', 'a b'), 'https://wa.me/14155550142?text=a%20b');
});

test('HTTP API end-to-end: create → driver milestone → POD → alerts/messages → paid', async () => {
  const srv = createApp({ dataFile: null }); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  try {
    const post = async (p, b) => { const r = await fetch(baseUrl + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return [r.status, await r.json()]; };
    const [code, c] = await post('/api/consignments', { ...base, lrNumber: 'LR-API-1', driverPhone: '+14155550142', ewayBill: { number: 'EWB9', expiresAt: new Date(Date.now() + 5 * 3600000).toISOString() } });
    assert.equal(code, 201); assert.match(c.driverLink, /\/driver\//);
    const token = c.driverLink.split('/driver/')[1];
    assert.equal((await post(`/api/driver/${token}/milestone`, { status: 'dispatched' }))[1].status, 'dispatched');
    const alerts = await (await fetch(baseUrl + '/api/alerts')).json();
    assert.equal(alerts.eway[0].level, 'critical');
    const [, pod] = await post(`/api/driver/${token}/pod`, { receiverName: 'Receiver' });
    assert.equal(pod.podRecorded, true);
    const msgs = await (await fetch(`${baseUrl}/api/consignments/${c.id}/messages`)).json();
    assert.match(msgs.messages.podReceivedPaymentDue.en, /Proof of delivery/); assert.match(msgs.waLinks.driver, /wa\.me/);
    assert.equal((await post(`/api/consignments/${c.id}/paid`, { reference: 'UTR1' }))[1].paymentState.state, 'paid');
    assert.match(await (await fetch(baseUrl + '/')).text(), /Proof of delivery/);
    assert.match(await (await fetch(`${baseUrl}/driver/${token}`)).text(), /Driver update|driver update/);
    // legacy v2 driver links keep working
    assert.equal((await fetch(`${baseUrl}/d/${token}`)).status, 200);
  } finally { srv.close(); }
});
