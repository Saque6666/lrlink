'use strict';
/* Notifications — live alerts derived from consignments (shared.js). */
(function () {
  const { $, esc, badge, getNotifications, markNotificationsRead, loadError } = window.LR;
  let items = [];
  function render() {
    const f = $('notifFilter').value;
    const rows = items.filter((n) => !f || (f === 'unread' ? !n.read : n.type === f));
    $('notifKpis').innerHTML = [
      ['Unread', items.filter((n) => !n.read).length, items.some((n) => !n.read) ? 'warn' : 'ok'],
      ['Overdue', items.filter((n) => n.type === 'overdue').length, 'bad'],
      ['Due soon', items.filter((n) => n.type === 'due_soon').length, 'warn'],
      ['Document alerts', items.filter((n) => n.type === 'document').length, ''],
    ].map(([k, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${k}</span></div>`).join('');
    $('notifList').innerHTML = rows.length ? rows.map((n) => `
      <article class="card notif ${n.read ? 'read' : 'unread'}">
        <div class="notif-main"><b>${esc(n.title)}</b> ${badge(n.level)}
        <p class="mut">${esc(n.text)}</p></div>
        <div class="rowbtns"><a class="rowlink" href="${esc(n.href)}">Open</a>
        ${n.read ? '' : `<button type="button" data-read="${esc(n.id)}">Mark read</button>`}</div>
      </article>`).join('')
      : `<div class="empty"><h3>You're all caught up</h3>
         <p>No ${f ? 'matching ' : ''}notifications right now. Overdue payments, due-soon
         receivables and document expiry alerts will appear here automatically.</p>
         <a class="btn" href="/dashboard">Back to dashboard</a></div>`;
    document.querySelectorAll('[data-read]').forEach((b) =>
      b.addEventListener('click', () => { markNotificationsRead([b.dataset.read]); load(); }));
  }
  async function load() {
    try { items = await getNotifications(); render(); }
    catch (e) { loadError(e, load); }
  }
  $('notifFilter').addEventListener('input', render);
  $('markAllRead').addEventListener('click', () => { markNotificationsRead(items.map((n) => n.id)); load(); });
  $('refreshBtn').addEventListener('click', load);
  window.LR.state.onRefresh = load;
  load();
})();
