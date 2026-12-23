'use strict';
/* LRLink v3 shared module — loaded by every page before its own script.
   Owns: formatting, API access, the offline mutation queue (same
   localStorage key as v2 so queued writes survive the upgrade),
   banners, toast, dialogs, consignment table + actions, PWA install,
   service-worker registration. Page scripts own only their module. */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (n, cur = 'USD') => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n || 0); } catch { return `${cur} ${(n || 0).toLocaleString()}`; } };
  const dstr = (iso) => iso ? new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const dtstr = (iso) => iso ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  const label = (s) => String(s || '').replaceAll('_', ' ');
  const QUEUE_KEY = 'lrlink-offline-queue-v2'; // unchanged from v2 on purpose
  const state = { consignments: [], summary: null, deferredInstall: null, onRefresh: null };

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
    const q = getQueue(); if (!q.length || !navigator.onLine) { renderBanners(); return; }
    const failed = [];
    for (const item of q) {
      try {
        const r = await fetch(item.path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item.payload) });
        if (r.status === 503) { failed.push(item); continue; } // still offline: keep queued
        if (!r.ok) { const j = await r.json().catch(() => ({}));
          toast(`Queued "${item.what}" could not sync: ${j.error || r.status}. It stays in the queue — review in Settings.`); failed.push(item); }
      } catch { failed.push(item); }
    }
    const synced = q.length - failed.length;
    setQueue(failed);
    if (synced) { toast(`Synced ${synced} queued update${synced > 1 ? 's' : ''}.`); if (state.onRefresh) state.onRefresh(); }
  }
  function renderBanners() {
    const off = $('offlineBanner'); if (off) off.classList.toggle('show', !navigator.onLine);
    const q = getQueue(); const qb = $('queueBanner');
    if (qb) { qb.classList.toggle('show', q.length > 0);
      qb.innerHTML = q.length
        ? `⏳ ${q.length} update${q.length > 1 ? 's' : ''} saved on this device, waiting to sync: ${q.map((i) => esc(i.what)).join('; ')}. <button type="button" id="queueSyncBtn">Sync now</button> <a href="/settings">Review queue</a>` : '';
      const b = $('queueSyncBtn'); if (b) b.addEventListener('click', syncQueue); }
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
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5200); }
  function loadError(e, retry) {
    const el = $('loadError'); if (!el) return;
    el.innerHTML = `<div class="errorbox"><h3>Couldn't load data</h3><p>${esc(e.message)}</p>
      <p>Your on-device queue is safe. Check your connection and retry.</p>
      <button class="btn" type="button" id="retryBtn">Retry</button></div>`;
    const b = $('retryBtn'); if (b && retry) b.addEventListener('click', () => { el.innerHTML = ''; retry(); });
  }
  const settings = () => { try { return JSON.parse(localStorage.getItem('lrlink-settings') || '{}'); } catch { return {}; } };

  /* ---------- rendering helpers ---------- */
  const badge = (s) => `<span class="badge ${esc(s)}">${esc(label(s))}</span>`;
  const pipeline = (cs) => ['created', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered'].map((s) =>
    `<div><b>${cs.filter((c) => c.status === s).length}</b><span>${label(s)}</span></div>`).join('');
  const emptyState = (title, text) => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>
    <a class="btn" href="/consignments/new">Create consignment</a>
    <button class="btn ghost" type="button" onclick="LR.seed()">Load sample data</button></div>`;
  function consTable(cs, actions = true) {
    if (!cs.length) return emptyState('Nothing here yet', 'Create a consignment or load sample data to see LRLink in action.');
    return `<table><thead><tr><th>Consignment / Route</th><th>Customer</th><th>Status</th><th>POD → Payment</th><th>Document</th>${actions ? '<th>Actions</th>' : ''}</tr></thead><tbody>` +
      cs.map((c) => `<tr>
        <td><a href="/consignments/${esc(c.id)}"><b>${esc(c.lrNumber)}</b></a> ${c.priority && c.priority !== 'standard' ? badge(c.priority) : ''}<br>${esc(c.origin)} → ${esc(c.destination)}<br><span class="mut">${esc(c.vehicleNumber || '')} ${esc(c.goods || '')}</span></td>
        <td>${esc(c.buyer)}<br><b>${money(c.amount, c.currency)}</b><br><span class="mut">${esc(c.invoiceNumber || '')}</span></td>
        <td>${badge(c.status)}</td>
        <td>${badge(c.paymentState.state)}${c.payment.dueDate ? `<br><span class="mut">due ${dstr(c.payment.dueDate)}</span>` : ''}${c.pod ? `<br><span class="mut">POD: ${esc(c.pod.receiverName)}, ${dstr(c.pod.receivedAt)}</span>` : ''}</td>
        <td>${c.ewayBill ? `${esc(c.ewayBill.number || 'document')}<br><span class="mut">expires ${dstr(c.ewayBill.expiresAt)}</span><br>${badge(c.ewayAlert?.level || 'delivered')}` : '—'}</td>
        ${actions ? `<td><div class="rowbtns">
          <a class="rowlink" href="/consignments/${esc(c.id)}">Details</a>
          <button type="button" onclick="LR.openMilestone('${c.id}')">Milestone</button>
          ${c.pod ? '' : `<button type="button" onclick="LR.openPod('${c.id}')">Record POD</button>`}
          ${c.pod && !c.payment.paidAt ? `<button type="button" onclick="LR.openPaid('${c.id}')">Mark paid</button>` : ''}
          <button type="button" onclick="LR.messages('${c.id}')">Messages</button>
        </div></td>` : ''}</tr>`).join('') + '</tbody></table>';
  }
  const bars = (rows, fmt = (v) => v) => { const max = Math.max(1, ...rows.map((r) => r.value));
    return rows.length ? rows.map((r) => `<div class="bar"><span>${esc(label(r.name))}</span><i style="width:${Math.max(2, r.value / max * 100)}%"></i><b>${fmt(r.value)}</b></div>`).join('') : '<p class="mut">No data yet.</p>'; };

  /* ---------- dialogs + actions (shared by every module) ---------- */
  let dialogAction = null;
  function openDialog(title, fieldsHtml, onSubmit, submitLabel = 'Save') {
    $('dlgTitle').textContent = title; $('dlgFields').innerHTML = fieldsHtml;
    $('dlgSubmit').textContent = submitLabel;
    dialogAction = onSubmit; $('dlg').showModal();
  }
  const byId = (id) => state.consignments.find((c) => c.id === id);
  async function need(id) { const c = byId(id); if (c) return c;
    const full = await api(`/api/consignments/${id}`); state.consignments.push(full); return full; }
  async function openMilestone(id) { const c = await need(id);
    openDialog(`Milestone — ${c.lrNumber}`, `<label>New status<select name="status">
      ${['dispatched', 'in_transit', 'out_for_delivery', 'delivered'].map((s) => `<option value="${s}">${label(s)}</option>`).join('')}</select></label>
      <label>Note (optional)<input name="note" placeholder="e.g. Reached border checkpoint"></label>`,
      async (d) => { const r = await write(`/api/consignments/${id}/milestone`, d, `Milestone ${label(d.status)} for ${c.lrNumber}`); if (!r.queued) toast('Milestone updated.'); });
  }
  async function openPod(id) { const c = await need(id);
    openDialog(`Proof of delivery — ${c.lrNumber}`, `
      <label>Receiver name *<input name="receiverName" required placeholder="Who signed for it?"></label>
      <label>Received at<input name="receivedAt" type="datetime-local"></label>
      <label>Photo reference<input name="photoRef" placeholder="Filename / message reference"></label>
      <label>Condition<select name="condition"><option>good</option><option>damaged</option><option>shortage</option></select></label>
      <label>Remarks<input name="remarks"></label><p class="mut">Recording POD starts the payment clock: due in ${c.paymentTermsDays} days.</p>`,
      async (d) => { if (d.receivedAt) d.receivedAt = new Date(d.receivedAt).toISOString(); else delete d.receivedAt;
        const r = await write(`/api/consignments/${id}/pod`, d, `POD for ${c.lrNumber}`); if (!r.queued) toast('POD recorded — payment clock started.'); });
  }
  async function openPaid(id) { const c = await need(id);
    openDialog(`Mark paid — ${c.lrNumber}`, `
      <label>Paid amount<input name="paidAmount" type="number" step="any" value="${c.amount}"></label>
      <label>Payment reference<input name="reference" placeholder="Bank / transfer reference"></label>
      <label>Paid at<input name="paidAt" type="datetime-local"></label>`,
      async (d) => { d.paidAmount = Number(d.paidAmount); if (d.paidAt) d.paidAt = new Date(d.paidAt).toISOString(); else delete d.paidAt;
        const r = await write(`/api/consignments/${id}/paid`, d, `Payment for ${c.lrNumber}`); if (!r.queued) toast('Marked paid. 🎉'); });
  }
  async function messages(id) {
    try { const j = await api(`/api/consignments/${id}/messages`);
      const blocks = Object.entries(j.messages).filter(([k]) => k !== 'ewayExpiry').map(([k, v]) =>
        `<h3>${esc(label(k))}</h3><pre>${esc(v.en)}</pre><button type="button" class="btn ghost" onclick="navigator.clipboard.writeText(this.previousElementSibling.textContent);LR.toast('Copied — send it from your own number.')">Copy</button>`).join('');
      openDialog(`Messages — ${j.lrNumber}`, `${blocks}<p class="mut">${esc(j.note)}</p>
        ${j.waLinks.driver ? `<p><a href="${esc(j.waLinks.driver)}" target="_blank" rel="noopener">Open driver message in WhatsApp</a></p>` : ''}
        ${j.waLinks.buyerPayment ? `<p><a href="${esc(j.waLinks.buyerPayment)}" target="_blank" rel="noopener">Open payment reminder in WhatsApp</a></p>` : ''}`,
        async () => {}, 'Close');
    } catch (e) { toast(e.message); }
  }
  async function seed() {
    try { const r = await write('/api/demo/seed', {}, 'Load sample data');
      if (!r.queued) { toast('Sample data loaded — explore Dashboard, Payments and Reports.');
        if (state.onRefresh) state.onRefresh(); else location.href = '/dashboard'; } }
    catch (e) { toast(e.message); }
  }
  function exportCsv(params = {}) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    const a = document.createElement('a');
    a.href = '/api/export.csv' + (qs ? '?' + qs : ''); a.download = 'lrlink-consignments.csv';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Exporting consignments to CSV…');
  }
  async function shareSummary() {
    try { const s = state.summary || (await api('/api/consignments')).summary;
      const text = `LRLink summary: ${s.total} consignments · ${s.inTransit} in transit · ${s.awaitingPod} awaiting POD · ${money(s.outstandingAmount)} outstanding · ${s.overdue} overdue (${money(s.overdueAmount)}) · ${money(s.collectedAmount)} collected.`;
      if (navigator.share) { try { await navigator.share({ title: 'LRLink summary', text, url: location.origin + '/dashboard' }); return; } catch {} }
      await navigator.clipboard.writeText(text).catch(() => {}); toast('Summary copied to clipboard.');
    } catch (e) { toast(e.message); }
  }

  /* ---------- PWA install + service worker ---------- */
  async function installApp() {
    if (state.deferredInstall) { state.deferredInstall.prompt(); await state.deferredInstall.userChoice; state.deferredInstall = null; }
    else if (location.pathname !== '/settings') location.href = '/settings#installCard';
    else toast('Use the install instructions above for your device.');
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); state.deferredInstall = e;
    const b = $('installBtn'); if (b) b.style.display = ''; });
  window.addEventListener('appinstalled', () => { toast('LRLink installed 🎉');
    const b = $('installBtn'); if (b) b.style.display = 'none'; });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => toast('A new LRLink version is ready — reopen the app to update.'));
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'TRY_SYNC_QUEUE') syncQueue(); });
  }
  window.addEventListener('online', () => { renderBanners(); toast('Back online — syncing queued updates…'); syncQueue();
    if (state.onRefresh) state.onRefresh(); });
  window.addEventListener('offline', renderBanners);

  document.addEventListener('DOMContentLoaded', () => {
    const dlgForm = $('dlgForm');
    if (dlgForm) dlgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      try { await dialogAction(data); $('dlg').close(); if (state.onRefresh) state.onRefresh(); }
      catch (err) { toast(err.message); }
    });
    const cancel = $('dlgCancel'); if (cancel) cancel.addEventListener('click', () => $('dlg').close());
    const ib = $('installBtn'); if (ib) ib.addEventListener('click', installApp);
    renderBanners(); syncQueue();
  });

  window.LR = { $, esc, money, dstr, dtstr, label, badge, pipeline, bars, consTable, emptyState,
    api, write, toast, loadError, settings, state, getQueue, syncQueue, renderBanners,
    openDialog, openMilestone, openPod, openPaid, messages, seed, exportCsv, shareSummary, installApp };
})();
