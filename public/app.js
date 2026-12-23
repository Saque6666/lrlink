'use strict';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n, cur = 'USD') => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n || 0); } catch { return `${cur} ${(n || 0).toLocaleString()}`; } };
const dstr = (iso) => iso ? new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const label = (s) => String(s || '').replaceAll('_', ' ');
const QUEUE_KEY = 'lrlink-offline-queue-v2';
const state = { consignments: [], summary: null, analytics: null, customers: [], view: 'dashboard', deferredInstall: null };

/* ---------- offline queue: writes are NEVER silently lost ---------- */
const getQueue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; } };
const setQueue = (q) => { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); renderBanners(); };
function queueWrite(path, payload, what) {
  const q = getQueue();
  q.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 8), path, payload, what, at: new Date().toISOString() });
  setQueue(q);
  toast(`Saved on this device — "${what}" will sync when you're back online. Nothing was lost.`);
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.controller.postMessage('QUEUE_SYNC');
  if ('SyncManager' in window) navigator.serviceWorker.ready.then((r) => r.sync.register('lrlink-queue')).catch(() => {});
}
async function syncQueue() {
  let q = getQueue(); if (!q.length || !navigator.onLine) return;
  const failed = [];
  for (const item of q) {
    try {
      const r = await fetch(item.path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item.payload) });
      if (r.status === 503) { failed.push(item); continue; }        // still offline: keep queued
      if (!r.ok) { const j = await r.json().catch(() => ({}));
        toast(`Queued "${item.what}" could not sync: ${j.error || r.status}. It stays in the queue below — review in Settings.`); failed.push(item); continue; }
    } catch { failed.push(item); }
  }
  const synced = q.length - failed.length;
  setQueue(failed);
  if (synced) { toast(`Synced ${synced} queued update${synced > 1 ? 's' : ''}.`); loadAll(); }
}
function renderBanners() {
  $('offlineBanner').classList.toggle('show', !navigator.onLine);
  const q = getQueue();
  $('queueBanner').classList.toggle('show', q.length > 0);
  $('queueBanner').innerHTML = q.length
    ? `⏳ ${q.length} update${q.length > 1 ? 's' : ''} saved on this device, waiting to sync: ${q.map((i) => esc(i.what)).join('; ')}. <button onclick="syncQueue()">Sync now</button>` : '';
  const ql = $('queueList');
  if (ql) ql.innerHTML = q.length ? q.map((i) => `<div class="card"><b>${esc(i.what)}</b><br><span class="mut">${esc(i.at)} · ${esc(i.path)}</span><pre>${esc(JSON.stringify(i.payload, null, 2))}</pre></div>`).join('')
    : '<p class="mut">Queue is empty — everything has synced.</p>';
}

/* ---------- API ---------- */
async function api(path, opts) {
  const r = await fetch(path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}
async function write(path, payload, what) {
  if (!navigator.onLine) { queueWrite(path, payload, what); return { queued: true }; }
  try {
    return await api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  } catch (e) {
    if (e.message === 'offline' || e instanceof TypeError) { queueWrite(path, payload, what); return { queued: true }; }
    throw e;
  }
}
let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5200); }

/* ---------- navigation ---------- */
const VIEWS = ['dashboard', 'consignments', 'create', 'tracking', 'pod', 'payments', 'customers', 'reports', 'settings'];
function show(view) {
  state.view = VIEWS.includes(view) ? view : 'dashboard';
  document.querySelectorAll('section.view').forEach((s) => s.classList.toggle('active', s.id === 'view-' + state.view));
  document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === state.view));
  if (location.hash !== '#' + state.view) history.replaceState(null, '', '#' + state.view);
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => show(b.dataset.nav)));

/* ---------- rendering helpers ---------- */
const badge = (s) => `<span class="badge ${esc(s)}">${esc(label(s))}</span>`;
const pipeline = (cs) => ['created', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered'].map((s) =>
  `<div><b>${cs.filter((c) => c.status === s).length}</b><span>${label(s)}</span></div>`).join('');
function consTable(cs, actions = true) {
  if (!cs.length) return `<div class="empty"><h3>Nothing here yet</h3><p>Create a consignment or load sample data to see LRLink in action.</p>
    <button class="btn" onclick="show('create')">Create consignment</button> <button class="btn ghost" onclick="seed()">Load sample data</button></div>`;
  return `<table><thead><tr><th>Consignment / Route</th><th>Customer</th><th>Status</th><th>POD → Payment</th><th>Document</th>${actions ? '<th>Actions</th>' : ''}</tr></thead><tbody>` +
    cs.map((c) => `<tr>
      <td><b>${esc(c.lrNumber)}</b> ${c.priority && c.priority !== 'standard' ? badge(c.priority) : ''}<br>${esc(c.origin)} → ${esc(c.destination)}<br><span class="mut">${esc(c.vehicleNumber || '')} ${esc(c.goods || '')}</span></td>
      <td>${esc(c.buyer)}<br><b>${money(c.amount, c.currency)}</b><br><span class="mut">${esc(c.invoiceNumber || '')}</span></td>
      <td>${badge(c.status)}</td>
      <td>${badge(c.paymentState.state)}${c.payment.dueDate ? `<br><span class="mut">due ${dstr(c.payment.dueDate)}</span>` : ''}${c.pod ? `<br><span class="mut">POD: ${esc(c.pod.receiverName)}, ${dstr(c.pod.receivedAt)}</span>` : ''}</td>
      <td>${c.ewayBill ? `${esc(c.ewayBill.number || 'document')}<br><span class="mut">expires ${dstr(c.ewayBill.expiresAt)}</span><br>${badge(c.ewayAlert?.level || 'delivered')}` : '—'}</td>
      ${actions ? `<td><div class="rowbtns">
        <button onclick="detail('${c.id}')">Details</button>
        <button onclick="openMilestone('${c.id}')">Milestone</button>
        ${c.pod ? '' : `<button onclick="openPod('${c.id}')">Record POD</button>`}
        ${c.pod && !c.payment.paidAt ? `<button onclick="openPaid('${c.id}')">Mark paid</button>` : ''}
        <button onclick="messages('${c.id}')">Messages</button>
      </div></td>` : ''}</tr>`).join('') + '</tbody></table>';
}
function filtered() {
  const q = ($('q').value || '').toLowerCase(), st = $('fStatus').value, pay = $('fPayment').value, sort = $('fSort').value;
  let cs = state.consignments.filter((c) =>
    (!q || JSON.stringify(c).toLowerCase().includes(q)) && (!st || c.status === st) && (!pay || c.paymentState.state === pay));
  const by = { newest: (a, b) => b.createdAt.localeCompare(a.createdAt), oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    amount_desc: (a, b) => b.amount - a.amount, amount_asc: (a, b) => a.amount - b.amount,
    due: (a, b) => (a.payment.dueDate || '9999').localeCompare(b.payment.dueDate || '9999') };
  return cs.sort(by[sort] || by.newest);
}
function renderAll() {
  const s = state.summary, cs = state.consignments; if (!s) return;
  $('kpis').innerHTML = [
    ['Consignments', s.total, ''], ['In transit', s.inTransit, ''], ['Awaiting POD', s.awaitingPod, 'warn'],
    ['Due soon', s.dueSoon, 'warn'], ['Overdue', s.overdue, 'bad'],
    ['Outstanding', money(s.outstandingAmount), 'warn'], ['Overdue amount', money(s.overdueAmount), 'bad'],
    ['Collected', money(s.collectedAmount), 'ok'], ['Document alerts', s.ewayAlerts.length, s.ewayAlerts.length ? 'bad' : 'ok'],
  ].map(([k, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${k}</span></div>`).join('');
  $('pipeline').innerHTML = pipeline(cs);
  const alerts = [
    ...s.ewayAlerts.map((a) => `<div class="card">⚠️ Document ${badge(a.level)} for <b>${esc(a.lrNumber)}</b> — ${a.hoursLeft < 0 ? 'expired' : Math.ceil(a.hoursLeft) + 'h left'}</div>`),
    ...cs.filter((c) => c.paymentState.state === 'overdue').map((c) => `<div class="card">💸 <b>${esc(c.lrNumber)}</b> · ${esc(c.buyer)} — ${money(c.amount, c.currency)} is ${c.paymentState.daysOverdue}d overdue (due ${dstr(c.payment.dueDate)})</div>`),
  ];
  $('alerts').innerHTML = alerts.length ? alerts.join('') : '<div class="card">✅ No document or overdue-payment alerts right now.</div>';
  $('recent').innerHTML = consTable(cs.slice(0, 5));
  $('list').innerHTML = consTable(filtered());
  $('trackingList').innerHTML = consTable(cs.filter((c) => c.status !== 'delivered'));
  $('podList').innerHTML = consTable(cs.filter((c) => !c.pod));
  const recv = cs.filter((c) => c.pod && !c.payment.paidAt);
  $('paymentsList').innerHTML = (recv.length ? consTable(recv) :
    '<div class="empty"><h3>No open receivables</h3><p>Record a proof of delivery and the payment clock starts here automatically.</p></div>') +
    `<div class="card"><h3>Receivables aging (overdue)</h3>${Object.entries(s.aging).map(([k, v]) => `<div class="bar"><span>${k}</span><i style="width:${s.overdueAmount ? Math.max(2, v / s.overdueAmount * 100) : 2}%"></i><b>${money(v)}</b></div>`).join('')}</div>`;
  $('customersList').innerHTML = state.customers.length
    ? `<table><thead><tr><th>Customer</th><th>Consignments</th><th>Invoiced</th><th>Outstanding</th><th>Overdue</th><th>Paid</th></tr></thead><tbody>` +
      state.customers.map((c) => `<tr><td><b>${esc(c.name)}</b><br><span class="mut">${esc(c.phone || '')}</span></td><td>${c.consignments}</td><td>${money(c.invoiced)}</td><td>${money(c.outstanding)}</td><td>${money(c.overdue)}</td><td>${money(c.paid)}</td></tr>`).join('') + '</tbody></table>'
    : '<div class="empty"><h3>No customers yet</h3><p>Customers appear here automatically from consignments.</p></div>';
  renderReports(); renderBanners();
}
function renderReports() {
  const a = state.analytics; if (!a) return;
  const bars = (rows, fmt = (v) => v) => { const max = Math.max(1, ...rows.map((r) => r.value));
    return rows.length ? rows.map((r) => `<div class="bar"><span>${esc(label(r.name))}</span><i style="width:${Math.max(2, r.value / max * 100)}%"></i><b>${fmt(r.value)}</b></div>`).join('') : '<p class="mut">No data yet.</p>'; };
  $('reports').innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${money(a.invoiced)}</b><span>Invoiced</span></div>
      <div class="kpi ok"><b>${money(a.collected)}</b><span>Collected (${a.collectionRate}%)</span></div>
      <div class="kpi"><b>${a.avgDaysPodToPayment ?? '—'}</b><span>Avg days POD → payment</span></div>
      <div class="kpi"><b>${a.avgDaysToPod ?? '—'}</b><span>Avg days to POD</span></div>
    </div>
    <div class="card"><h3>Pipeline by status</h3>${bars(Object.entries(a.byStatus).map(([name, value]) => ({ name, value })))}</div>
    <div class="card"><h3>Top routes</h3>${bars(a.topRoutes)}</div>
    <div class="card"><h3>Top customers by invoiced value</h3>${bars(a.topCustomers, (v) => money(v))}</div>
    <div class="card"><h3>Consignments by month</h3>${bars(a.byMonth.map((m) => ({ name: m.month, value: m.count })))}</div>`;
}

/* ---------- data ---------- */
async function loadAll() {
  try {
    const [main, analytics, customers] = await Promise.all([api('/api/consignments'), api('/api/analytics'), api('/api/customers')]);
    state.consignments = main.consignments; state.summary = main.summary;
    state.analytics = analytics; state.customers = customers.customers;
    $('loadError').innerHTML = ''; renderAll();
  } catch (e) {
    $('loadError').innerHTML = `<div class="errorbox"><h3>Couldn't load your consignments</h3><p>${esc(e.message)}</p>
      <p>Your on-device queue is safe. Check your connection and retry.</p><button class="btn" onclick="loadAll()">Retry</button></div>`;
  }
}
async function seed() {
  try { const r = await write('/api/demo/seed', {}, 'Load sample data');
    if (!r.queued) { toast('Sample data loaded — explore Dashboard, Payments and Reports.'); loadAll(); } }
  catch (e) { toast(e.message); }
}

/* ---------- dialogs ---------- */
let dialogAction = null;
function openDialog(title, fieldsHtml, onSubmit) {
  $('dlgTitle').textContent = title; $('dlgFields').innerHTML = fieldsHtml;
  dialogAction = onSubmit; $('dlg').showModal();
}
$('dlgForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  try { await dialogAction(data); $('dlg').close(); loadAll(); }
  catch (err) { toast(err.message); }
});
const byId = (id) => state.consignments.find((c) => c.id === id);
function openMilestone(id) { const c = byId(id);
  openDialog(`Milestone — ${c.lrNumber}`, `<label>New status<select name="status">
    ${['dispatched', 'in_transit', 'out_for_delivery', 'delivered'].map((s) => `<option value="${s}">${label(s)}</option>`).join('')}</select></label>
    <label>Note (optional)<input name="note" placeholder="e.g. Reached border checkpoint"></label>`,
    async (d) => { const r = await write(`/api/consignments/${id}/milestone`, d, `Milestone ${label(d.status)} for ${c.lrNumber}`); if (!r.queued) toast('Milestone updated.'); });
}
function openPod(id) { const c = byId(id);
  openDialog(`Proof of delivery — ${c.lrNumber}`, `
    <label>Receiver name *<input name="receiverName" required placeholder="Who signed for it?"></label>
    <label>Received at<input name="receivedAt" type="datetime-local"></label>
    <label>Photo reference<input name="photoRef" placeholder="Filename / message reference"></label>
    <label>Condition<select name="condition"><option>good</option><option>damaged</option><option>shortage</option></select></label>
    <label>Remarks<input name="remarks"></label><p class="mut">Recording POD starts the payment clock: due in ${c.paymentTermsDays} days.</p>`,
    async (d) => { if (d.receivedAt) d.receivedAt = new Date(d.receivedAt).toISOString(); else delete d.receivedAt;
      const r = await write(`/api/consignments/${id}/pod`, d, `POD for ${c.lrNumber}`); if (!r.queued) toast('POD recorded — payment clock started.'); });
}
function openPaid(id) { const c = byId(id);
  openDialog(`Mark paid — ${c.lrNumber}`, `
    <label>Paid amount<input name="paidAmount" type="number" step="any" value="${c.amount}"></label>
    <label>Payment reference<input name="reference" placeholder="Bank / transfer reference"></label>
    <label>Paid at<input name="paidAt" type="datetime-local"></label>`,
    async (d) => { d.paidAmount = Number(d.paidAmount); if (d.paidAt) d.paidAt = new Date(d.paidAt).toISOString(); else delete d.paidAt;
      const r = await write(`/api/consignments/${id}/paid`, d, `Payment for ${c.lrNumber}`); if (!r.queued) toast('Marked paid. 🎉'); });
}
async function detail(id) {
  try { const c = await api(`/api/consignments/${id}`);
    openDialog(`${c.lrNumber} — ${c.origin} → ${c.destination}`, `<pre>${esc(JSON.stringify(c, null, 2))}</pre>
      <p class="mut">Driver link (milestones only, no live GPS, expires ${dstr(c.driverTokenExpiresAt)}):</p>
      <input readonly value="${esc(c.driverLink)}" onclick="this.select()">`, async () => {});
    $('dlgSubmit').textContent = 'Close';
  } catch (e) { toast(e.message); }
}
async function messages(id) {
  try { const j = await api(`/api/consignments/${id}/messages`);
    const blocks = Object.entries(j.messages).filter(([k]) => k !== 'ewayExpiry').map(([k, v]) =>
      `<h3>${esc(label(k))}</h3><pre>${esc(v.en)}</pre><button type="button" class="btn ghost" onclick="navigator.clipboard.writeText(this.previousElementSibling.textContent);toast('Copied — send it from your own number.')">Copy</button>`).join('');
    openDialog(`Messages — ${j.lrNumber}`, `${blocks}<p class="mut">${esc(j.note)}</p>
      ${j.waLinks.driver ? `<p><a href="${esc(j.waLinks.driver)}" target="_blank" rel="noopener">Open driver message in WhatsApp</a></p>` : ''}
      ${j.waLinks.buyerPayment ? `<p><a href="${esc(j.waLinks.buyerPayment)}" target="_blank" rel="noopener">Open payment reminder in WhatsApp</a></p>` : ''}`, async () => {});
    $('dlgSubmit').textContent = 'Close';
  } catch (e) { toast(e.message); }
}

/* ---------- create / export / share ---------- */
$('createForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  d.amount = Number(d.amount); d.paymentTermsDays = Number(d.paymentTermsDays || 15);
  if (d.packages) d.packages = Number(d.packages); else delete d.packages;
  if (d.weightKg) d.weightKg = Number(d.weightKg); else delete d.weightKg;
  if (d.expectedDeliveryAt) d.expectedDeliveryAt = new Date(d.expectedDeliveryAt).toISOString(); else delete d.expectedDeliveryAt;
  if (d.docNumber || d.docDistanceKm) d.ewayBill = { number: d.docNumber || undefined, distanceKm: d.docDistanceKm ? Number(d.docDistanceKm) : undefined };
  delete d.docNumber; delete d.docDistanceKm;
  Object.keys(d).forEach((k) => { if (d[k] === '') delete d[k]; });
  try { const r = await write('/api/consignments', d, `Create consignment ${d.lrNumber}`);
    if (r.queued) { $('createOut').innerHTML = '<div class="card">📴 Saved on this device and queued — it will be created automatically when you reconnect.</div>'; }
    else { $('createOut').innerHTML = `<div class="card">✅ Created <b>${esc(r.lrNumber)}</b>.<br>Driver link (no app, milestones only):<br>
      <input readonly style="width:100%" value="${esc(r.driverLink)}" onclick="this.select()">
      <div class="rowbtns" style="margin-top:8px"><button onclick="navigator.clipboard.writeText('${esc(r.driverLink)}');toast('Driver link copied')">Copy link</button>
      <button onclick="messages('${r.id}')">Message templates</button><button onclick="show('consignments')">View consignments</button></div></div>`;
      e.target.reset(); loadAll(); }
  } catch (err) { toast(err.message); }
});
function exportCsv() {
  const rows = filtered();
  const head = ['LR', 'Invoice', 'Shipper', 'Customer', 'Origin', 'Destination', 'Status', 'Currency', 'Amount', 'POD receiver', 'Payment due', 'Payment state'];
  const csv = [head, ...rows.map((c) => [c.lrNumber, c.invoiceNumber, c.shipper, c.buyer, c.origin, c.destination, c.status, c.currency, c.amount, c.pod?.receiverName, c.payment.dueDate, c.paymentState.state])]
    .map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'lrlink-consignments.csv'; a.click();
  URL.revokeObjectURL(a.href); toast(`Exported ${rows.length} consignments to CSV.`);
}
async function shareSummary() {
  const s = state.summary; if (!s) return;
  const text = `LRLink summary: ${s.total} consignments · ${s.inTransit} in transit · ${s.awaitingPod} awaiting POD · ${money(s.outstandingAmount)} outstanding · ${s.overdue} overdue (${money(s.overdueAmount)}) · ${money(s.collectedAmount)} collected.`;
  if (navigator.share) { try { await navigator.share({ title: 'LRLink summary', text, url: location.href }); return; } catch {} }
  await navigator.clipboard.writeText(text).catch(() => {}); toast('Summary copied to clipboard.');
}
['q', 'fStatus', 'fPayment', 'fSort'].forEach((id) => $(id).addEventListener('input', () => { $('list').innerHTML = consTable(filtered()); }));

/* ---------- PWA install ---------- */
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); state.deferredInstall = e; $('installBtn').style.display = ''; $('installCard').style.display = ''; });
window.addEventListener('appinstalled', () => { toast('LRLink installed 🎉'); $('installBtn').style.display = 'none'; });
async function installApp() {
  if (state.deferredInstall) { state.deferredInstall.prompt(); await state.deferredInstall.userChoice; state.deferredInstall = null; }
  else { show('settings'); toast('Use the install instructions in Settings / Help for your device.'); }
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => toast('A new LRLink version is ready — reopen the app to update.'));
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'TRY_SYNC_QUEUE') syncQueue(); });
}
window.addEventListener('online', () => { renderBanners(); toast('Back online — syncing queued updates…'); syncQueue(); loadAll(); });
window.addEventListener('offline', renderBanners);

/* ---------- settings ---------- */
function saveSettings() {
  const cur = $('setCurrency').value;
  localStorage.setItem('lrlink-settings', JSON.stringify({ currency: cur, company: $('setCompany').value }));
  document.querySelector('[name=currency]').value = cur; toast('Settings saved on this device.');
}
try { const s = JSON.parse(localStorage.getItem('lrlink-settings') || '{}');
  if (s.currency) { $('setCurrency').value = s.currency; document.querySelector('[name=currency]').value = s.currency; }
  if (s.company) $('setCompany').value = s.company; } catch {}

show((location.hash || '#dashboard').slice(1));
renderBanners(); loadAll(); syncQueue();
