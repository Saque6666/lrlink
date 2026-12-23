'use strict';
/* Driver trip page (/driver/:token, legacy /d/:token) — milestones + POD,
   offline queue on the driver's phone (same key as v2). No amounts shown. */
(function () {
  const token = decodeURIComponent(location.pathname.replace(/^\/(driver|d)\//, ''));
  const QUEUE_KEY = 'lrlink-driver-queue-v2'; // unchanged from v2 on purpose
  const STAGES = [['dispatched', '🚚 Dispatched'], ['in_transit', '🛣️ In transit'],
    ['out_for_delivery', '📍 Out for delivery'], ['delivered', '✅ Delivered']];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const getQ = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; } };
  function banner() { $('offline').classList.toggle('show', !navigator.onLine || getQ().length > 0); }
  async function send(path, payload, what) {
    const queue = () => { const q = getQ(); q.push({ path, payload, what });
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); banner();
      $('out').textContent = '📴 Saved on this phone — "' + what + '" will send when you reconnect.'; return { queued: true }; };
    if (!navigator.onLine) return queue();
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 503) return queue();
      if (!r.ok) throw new Error(j.error || 'failed');
      return j;
    } catch (e) { if (e instanceof TypeError) return queue(); throw e; }
  }
  async function syncQ() {
    const q = getQ(); if (!q.length || !navigator.onLine) { banner(); return; }
    const left = [];
    for (const i of q) {
      try { const r = await fetch(i.path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(i.payload) });
        if (!r.ok && r.status === 503) left.push(i); } catch { left.push(i); }
    }
    localStorage.setItem(QUEUE_KEY, JSON.stringify(left)); banner();
    if (!left.length) load();
  }
  async function load() {
    try {
      const r = await fetch('/api/driver/' + encodeURIComponent(token));
      const c = await r.json();
      if (!r.ok) throw new Error(c.error);
      document.title = `${c.lrNumber} · Driver update · LRLink`;
      $('info').innerHTML = '<b>' + esc(c.lrNumber) + '</b><br>' + esc(c.origin) + ' → ' + esc(c.destination) +
        '<br>Vehicle: ' + esc(c.vehicleNumber || '-') + '<br>Status: <b>' + esc(c.status.replaceAll('_', ' ')) + '</b>' +
        (c.podRecorded ? '<br>✅ Proof of delivery recorded' : '');
      const idx = ['created', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered'].indexOf(c.status);
      $('miles').innerHTML = STAGES.map(([s, lbl], i) =>
        '<button type="button" class="mile-btn' + (i + 1 <= idx ? ' done' : '') + '" data-mile="' + s + '">' +
        lbl + (i + 1 <= idx ? ' ✓' : '') + '</button>').join('');
      document.querySelectorAll('[data-mile]').forEach((b) =>
        b.addEventListener('click', () => mile(b.dataset.mile)));
    } catch (e) { $('info').textContent = '⚠️ ' + e.message; }
    banner();
  }
  async function mile(s) {
    try { const r = await send('/api/driver/' + encodeURIComponent(token) + '/milestone',
      { status: s }, 'Milestone ' + s.replaceAll('_', ' '));
      if (!r.queued) load(); } catch (e) { alert(e.message); }
  }
  $('podBtn').addEventListener('click', async () => {
    const receiverName = $('receiver').value.trim();
    if (!receiverName) { alert('Receiver name is required'); return; }
    try {
      const r = await send('/api/driver/' + encodeURIComponent(token) + '/pod',
        { receiverName, photoRef: $('photo').value, condition: $('condition').value }, 'Proof of delivery');
      if (!r.queued) { $('out').textContent = '✅ Proof of delivery recorded. Please also send the POD photo to dispatch.'; load(); }
    } catch (e) { alert(e.message); }
  });
  window.addEventListener('online', syncQ);
  window.addEventListener('offline', banner);
  load(); syncQ();
})();
