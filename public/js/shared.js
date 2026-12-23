'use strict';
/* LRLink v4.1 shared module — loaded by every page before its own script.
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
    if (!navigator.onLine) { queueWrite(path, payload, what); markInstallEngaged(); return { queued: true }; }
    try {
      const r = await api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      markInstallEngaged(); // first consignment / POD / payment = engaged
      return r;
    } catch (e) {
      if (e.message === 'offline' || e instanceof TypeError) { queueWrite(path, payload, what); markInstallEngaged(); return { queued: true }; }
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
  const saveSettings = (patch) => { const next = { ...settings(), ...patch };
    localStorage.setItem('lrlink-settings', JSON.stringify(next)); return next; };
  const profile = () => { try { return JSON.parse(localStorage.getItem('lrlink-profile') || '{}'); } catch { return {}; } };
  const initials = (name) => (String(name || '').trim().split(/\s+/).filter(Boolean)
    .slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'LR');
  function saveProfile(patch) { const next = { ...profile(), ...patch };
    localStorage.setItem('lrlink-profile', JSON.stringify(next)); renderProfileChrome(); return next; }
  function renderProfileChrome() {
    const p = profile();
    const av = $('avatarInitials'); if (av) av.textContent = initials(p.name);
    const nm = $('avatarName'); if (nm) nm.textContent = p.name || 'Operator';
    const mn = $('profileMenuName'); if (mn) mn.textContent = p.name || 'Operator';
    const ms = $('profileMenuSub');
    if (ms) ms.textContent = [p.role, p.company].filter(Boolean).join(' · ') || 'Local profile · no account sign-in yet';
  }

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
    if (state.summary?.total > 0) {
      const ok = await confirmDialog('Load sample data?',
        'Six labelled sample consignments will be added alongside your existing data.', 'Load sample data');
      if (!ok) return;
    }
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


  /* ---------- confirm dialog (reuses the shared dialog) ---------- */
  function confirmDialog(title, text, confirmLabel = 'Confirm') {
    return new Promise((resolve) => {
      openDialog(title, `<p>${esc(text)}</p>`, async () => resolve(true), confirmLabel);
      const dlg = $('dlg');
      const onClose = () => { dlg.removeEventListener('close', onClose); resolve(false); };
      dlg.addEventListener('close', onClose);
    });
  }

  /* ---------- notifications: live alerts from consignments ---------- */
  const READ_KEY = 'lrlink-notif-read';
  const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]')); } catch { return new Set(); } };
  function buildNotifications(cs) {
    const prefs = settings(); const read = readSet(); const out = [];
    for (const c of cs) {
      const ps = c.paymentState || {};
      if (ps.state === 'overdue' && prefs.notifyOverdue !== false)
        out.push({ id: `overdue:${c.id}:${c.payment?.dueDate || ''}`, type: 'overdue', level: 'overdue',
          title: `${c.lrNumber} payment overdue`,
          text: `${c.buyer} · ${money(c.amount, c.currency)} · ${ps.daysOverdue || 0}d overdue (due ${dstr(c.payment?.dueDate)})`,
          href: '/payments?payment=overdue', rank: 0 });
      if (ps.state === 'due_soon' && prefs.notifyDueSoon !== false)
        out.push({ id: `due_soon:${c.id}:${c.payment?.dueDate || ''}`, type: 'due_soon', level: 'due_soon',
          title: `${c.lrNumber} payment due soon`,
          text: `${c.buyer} · ${money(c.amount, c.currency)} · due ${dstr(c.payment?.dueDate)}`,
          href: '/payments?payment=due_soon', rank: 2 });
      if (c.ewayAlert && prefs.notifyDocument !== false)
        out.push({ id: `document:${c.id}:${c.ewayBill?.expiresAt || ''}`, type: 'document', level: c.ewayAlert.level,
          title: `Document ${c.ewayAlert.level} — ${c.lrNumber}`,
          text: `${c.origin} → ${c.destination} · ${c.ewayAlert.hoursLeft < 0 ? 'expired' : Math.ceil(c.ewayAlert.hoursLeft) + 'h left'} · verify on the official portal`,
          href: `/consignments/${c.id}`, rank: 1 });
      if (!c.pod && c.status !== 'created' && prefs.notifyPod !== false)
        out.push({ id: `pod:${c.id}:${c.status}`, type: 'pod', level: 'warning',
          title: `${c.lrNumber} awaiting proof of delivery`,
          text: `${c.origin} → ${c.destination} · ${label(c.status)} · POD starts the payment clock`,
          href: '/pod', rank: 3 });
    }
    return out.map((n) => ({ ...n, read: read.has(n.id) }))
      .sort((a, b) => (a.read - b.read) || (a.rank - b.rank));
  }
  async function getNotifications() {
    const main = await api('/api/consignments');
    state.consignments = main.consignments; state.summary = main.summary;
    return buildNotifications(main.consignments);
  }
  function markNotificationsRead(ids) {
    const read = readSet(); ids.forEach((id) => read.add(id));
    localStorage.setItem(READ_KEY, JSON.stringify([...read].slice(-500)));
    refreshNotifications();
  }
  const isDriverTrip = /^\/(driver|d)\/[^/]+$/.test(location.pathname);
  async function refreshNotifications() {
    const badgeEl = $('bellBadge'); if (!badgeEl || isDriverTrip) return;
    try {
      const items = await getNotifications();
      const unread = items.filter((n) => !n.read).length;
      for (const el of [badgeEl, $('sideNotifBadge')]) {
        if (!el) continue;
        el.hidden = unread === 0; el.textContent = unread > 99 ? '99+' : String(unread);
      }
      const list = $('bellList');
      if (list) list.innerHTML = items.length ? items.slice(0, 6).map((n) => `
        <a class="notif-row ${n.read ? 'read' : 'unread'}" href="${esc(n.href)}" role="menuitem">
          <b>${esc(n.title)}</b><span>${esc(n.text)}</span></a>`).join('')
        : '<p class="mut panel-empty">You\'re all caught up — no overdue, due-soon, document or POD alerts.</p>';
      const mark = $('bellMarkRead');
      if (mark) mark.onclick = () => markNotificationsRead(items.map((n) => n.id));
    } catch { /* bell stays quiet offline; page load errors surface in-module */ }
  }

  /* ---------- header menus, global search, onboarding ---------- */
  function wireMenus() {
    const pairs = [['bellBtn', 'bellPanel'], ['profileBtn', 'profilePanel']];
    for (const [btnId, panelId] of pairs) {
      const btn = $(btnId), panel = $(panelId);
      if (!btn || !panel) continue;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = panel.hidden;
        pairs.forEach(([, pid]) => { const p = $(pid); if (p) p.hidden = true; });
        pairs.forEach(([bid]) => { const b = $(bid); if (b) b.setAttribute('aria-expanded', 'false'); });
        panel.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        if (open && btnId === 'bellBtn') refreshNotifications();
      });
      panel.addEventListener('click', (e) => e.stopPropagation());
    }
    const closeMenus = (refocus) => pairs.forEach(([bid, pid]) => {
      const p = $(pid), b = $(bid);
      if (p && !p.hidden && refocus && b) b.focus();
      if (p) p.hidden = true;
      if (b) b.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('click', () => closeMenus(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeMenus(true);
        const box = $('searchResults'); if (box) box.hidden = true; }
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
        const gs = $('globalSearch'); if (gs) { e.preventDefault(); gs.focus(); }
      }
    });
    const menuBtn = $('siteMenuBtn');
    if (menuBtn) menuBtn.addEventListener('click', () => {
      const nav = $('siteNav'); const open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }
  function wireSearch() {
    const input = $('globalSearch'), box = $('searchResults');
    if (!input || !box) return;
    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { box.hidden = true; return; }
      timer = setTimeout(async () => {
        try {
          const main = await api('/api/consignments?q=' + encodeURIComponent(q));
          const rows = main.consignments.slice(0, 6);
          box.innerHTML = rows.length ? rows.map((c) => `
            <a href="/consignments/${esc(c.id)}"><b>${esc(c.lrNumber)}</b>
            <span>${esc(c.origin)} → ${esc(c.destination)} · ${esc(c.buyer)} · ${esc(label(c.status))}</span></a>`).join('')
            + `<a class="search-all" href="/consignments?q=${encodeURIComponent(q)}">See all results →</a>`
            : `<p class="mut panel-empty">No consignments match “${esc(q)}”.</p>`;
          box.hidden = false;
        } catch { box.hidden = true; }
      }, 220);
    });
    document.addEventListener('click', (e) => { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
  }
  const ONBOARD_KEY = 'lrlink-onboarded-v4';
  function showOnboarding(force = false) {
    const dlg = $('onboardDlg');
    if (!dlg || isDriverTrip) return;
    if (!force && localStorage.getItem(ONBOARD_KEY)) return;
    if (!force && !['/', '/dashboard'].includes(location.pathname)) return;
    if (!dlg.open) dlg.showModal();
  }
  function wireOnboarding() {
    const dlg = $('onboardDlg'); if (!dlg) return;
    dlg.querySelectorAll('[data-onboard]').forEach((el) =>
      el.addEventListener('click', async () => {
        localStorage.setItem(ONBOARD_KEY, new Date().toISOString());
        if (el.dataset.onboard === 'sample') {
          dlg.close(); await seed();
          if (location.pathname === '/') location.href = '/dashboard';
        } else if (el.dataset.onboard === 'skip') dlg.close();
        // 'create' is a link — flag is set, navigation proceeds.
      }));
    dlg.addEventListener('cancel', () => localStorage.setItem(ONBOARD_KEY, new Date().toISOString()));
  }

  /* ---------- PWA install popup + service worker ----------
     Decision rules live in /js/install-core.js (pure, unit-tested):
     engagement-gated, dismissal cooldown, never standalone/driver.
     This section owns the beforeinstallprompt capture, the popup UI,
     the iOS instructions variant and appinstalled handling. */
  const IC = window.LRInstallCore || {};
  const INSTALL_KEYS = { dismissedAt: 'lrlink-install-dismissed-at',
    dismissCount: 'lrlink-install-dismiss-count',
    installed: 'lrlink-install-installed', views: 'lrlink-page-views' };
  const lsNum = (k) => { const n = Number(localStorage.getItem(k)); return Number.isFinite(n) ? n : 0; };
  let installEngaged = false;   // set by write()/seed or the 25s timer
  let installShown = false;     // at most once per page load
  let installPrevFocus = null;

  const installPlatform = () => IC.platform
    ? IC.platform(navigator.userAgent, navigator.maxTouchPoints) : 'desktop';
  const installStandalone = () => IC.isStandalone ? IC.isStandalone(window) : false;

  function renderInstallBtn() {
    const b = $('installBtn'); if (!b) return;
    const canPrompt = !!state.deferredInstall;
    const ios = installPlatform().startsWith('ios');
    b.style.display = (!installStandalone() &&
      !localStorage.getItem(INSTALL_KEYS.installed) && (canPrompt || ios)) ? '' : 'none';
  }

  function installPopupEl() {
    let el = $('installPop');
    if (el) return el;
    el = document.createElement('div');
    el.className = 'install-pop'; el.id = 'installPop'; el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'false');
    el.setAttribute('aria-labelledby', 'installPopTitle');
    el.setAttribute('aria-describedby', 'installPopText');
    el.tabIndex = -1;
    el.innerHTML = `
      <img src="/icons/icon-192.png" alt="" width="52" height="52" class="install-pop-icon">
      <div class="install-pop-body">
        <b id="installPopTitle">Install LRLink</b>
        <p id="installPopText">Dispatch to payment from your home screen — opens
          full-screen, works offline, and queued updates sync when you reconnect.</p>
        <ol class="install-steps" id="installSteps" hidden></ol>
        <div class="install-actions">
          <button class="btn" type="button" id="installPopBtn">Install app</button>
          <button class="btn ghost" type="button" id="installPopLater">Not now</button>
        </div>
      </div>
      <button class="install-x" type="button" id="installPopClose"
        aria-label="Dismiss install prompt">×</button>`;
    document.body.appendChild(el);
    $('installPopBtn').addEventListener('click', onInstallPopPrimary);
    $('installPopLater').addEventListener('click', () => dismissInstallPopup(true));
    $('installPopClose').addEventListener('click', () => dismissInstallPopup(true));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); dismissInstallPopup(true); }
    });
    return el;
  }

  function showInstallPopup(variant) {
    const el = installPopupEl();
    const steps = $('installSteps'), primary = $('installPopBtn');
    if (variant === 'ios') {
      steps.hidden = false;
      steps.innerHTML = '<li>Tap the <b>Share</b> button in Safari</li>' +
        '<li>Choose <b>Add to Home Screen</b></li><li>Tap <b>Add</b> — done</li>';
      primary.textContent = 'Got it';
    } else if (variant === 'ios-other') {
      steps.hidden = false;
      steps.innerHTML = '<li>Open <b>lrlink.vercel.app</b> in <b>Safari</b></li>' +
        '<li>Tap <b>Share → Add to Home Screen</b></li>';
      primary.textContent = 'Got it';
    } else {
      steps.hidden = true; steps.innerHTML = '';
      primary.textContent = 'Install app';
    }
    el.dataset.variant = variant;
    installPrevFocus = document.activeElement;
    el.hidden = false;
    installShown = true;
    el.focus({ preventScroll: true });
  }

  function hideInstallPopup() {
    const el = $('installPop'); if (el) el.hidden = true;
    if (installPrevFocus && document.contains(installPrevFocus))
      installPrevFocus.focus({ preventScroll: true });
    installPrevFocus = null;
  }

  function dismissInstallPopup(remember) {
    hideInstallPopup();
    if (remember) {
      localStorage.setItem(INSTALL_KEYS.dismissedAt, String(Date.now()));
      localStorage.setItem(INSTALL_KEYS.dismissCount,
        String(lsNum(INSTALL_KEYS.dismissCount) + 1));
    }
  }

  async function onInstallPopPrimary() {
    const variant = $('installPop')?.dataset.variant;
    if (variant === 'ios' || variant === 'ios-other') { dismissInstallPopup(true); return; }
    await promptInstall();
  }

  /* Fire the captured native prompt exactly once; a native dismissal
     counts as a dismissal (cooldown), acceptance marks installed. */
  async function promptInstall() {
    const deferred = state.deferredInstall;
    if (!deferred) return false;
    state.deferredInstall = null;
    hideInstallPopup();
    deferred.prompt();
    const choice = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (choice.outcome === 'accepted') {
      localStorage.setItem(INSTALL_KEYS.installed, new Date().toISOString());
      toast('Installing LRLink…');
    } else {
      localStorage.setItem(INSTALL_KEYS.dismissedAt, String(Date.now()));
      localStorage.setItem(INSTALL_KEYS.dismissCount,
        String(lsNum(INSTALL_KEYS.dismissCount) + 1));
    }
    renderInstallBtn();
    return true;
  }

  function maybeShowInstall() {
    if (installShown || !IC.decideInstall) return;
    const onboard = $('onboardDlg');
    const decision = IC.decideInstall({
      now: Date.now(),
      standalone: installStandalone(),
      installed: !!localStorage.getItem(INSTALL_KEYS.installed),
      dismissedAt: lsNum(INSTALL_KEYS.dismissedAt) || null,
      dismissCount: lsNum(INSTALL_KEYS.dismissCount),
      hasPrompt: !!state.deferredInstall,
      platform: installPlatform(),
      engaged: installEngaged || lsNum(INSTALL_KEYS.views) >= 2,
      isDriverTrip,
      dialogOpen: !!(onboard && onboard.open) || !!($('dlg') && $('dlg').open),
      path: location.pathname,
    });
    if (decision.show) showInstallPopup(decision.variant);
  }

  /* Engagement signals: a successful write (first consignment, POD,
     sample data…) or 25s on the page. A second page view also counts
     (checked after a short delay so it never pops instantly). */
  function markInstallEngaged() {
    if (installEngaged) return;
    installEngaged = true;
    setTimeout(maybeShowInstall, 1500);
  }

  async function installApp() {
    if (installStandalone()) { toast('LRLink is already installed on this device.'); return; }
    if (state.deferredInstall) { await promptInstall(); return; }
    const p = installPlatform();
    if (p === 'ios-safari') { showInstallPopup('ios'); return; }
    if (p === 'ios-other') { showInstallPopup('ios-other'); return; }
    if (location.pathname !== '/settings') location.href = '/settings#installCard';
    else toast('Use the install instructions above for your device.');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own popup at an engaged moment
    state.deferredInstall = e;
    renderInstallBtn();
    setTimeout(maybeShowInstall, IC.MIN_DELAY_MS || 4000);
  });
  window.addEventListener('appinstalled', () => {
    localStorage.setItem(INSTALL_KEYS.installed, new Date().toISOString());
    state.deferredInstall = null;
    hideInstallPopup(); renderInstallBtn();
    toast('LRLink installed 🎉');
  });
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      // Only announce an update when replacing an existing version —
      // updatefound also fires on the very first install.
      reg.addEventListener('updatefound', () => {
        if (hadController) toast('A new LRLink version is ready — reopen the app to update.');
      });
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
    if (!isDriverTrip) {
      localStorage.setItem(INSTALL_KEYS.views,
        String(Math.min(99, lsNum(INSTALL_KEYS.views) + 1)));
      renderInstallBtn();
      // Returning visitor (2nd+ view): eligible after a short delay.
      // First visit: only after 25s on page or a successful write.
      setTimeout(maybeShowInstall, IC.MIN_DELAY_MS || 4000);
      setTimeout(markInstallEngaged, IC.ENGAGE_DELAY_MS || 25000);
    }
    renderBanners(); syncQueue();
    renderProfileChrome(); wireMenus(); wireSearch(); wireOnboarding();
    refreshNotifications(); showOnboarding();
  });

  window.LR = { $, esc, money, dstr, dtstr, label, badge, pipeline, bars, consTable, emptyState,
    api, write, toast, loadError, settings, state, getQueue, syncQueue, renderBanners,
    openDialog, openMilestone, openPod, openPaid, messages, seed, exportCsv, shareSummary, installApp,
    saveSettings, profile, saveProfile, initials, confirmDialog,
    getNotifications, markNotificationsRead, refreshNotifications, showOnboarding,
    maybeShowInstall, showInstallPopup };
})();
