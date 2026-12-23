'use strict';
/* Proof of delivery module (/pod). */
(function () {
  const { $, money, consTable, api, loadError } = window.LR;
  async function load() {
    try {
      const main = await api('/api/consignments');
      const cs = main.consignments, s = main.summary;
      window.LR.state.consignments = cs; window.LR.state.summary = s;
      const awaiting = cs.filter((c) => !c.pod);
      const done = cs.filter((c) => c.pod)
        .sort((a, b) => b.pod.receivedAt.localeCompare(a.pod.receivedAt)).slice(0, 10);
      $('podKpis').innerHTML = [
        ['Awaiting POD', awaiting.length, awaiting.length ? 'warn' : 'ok'],
        ['Value awaiting POD', money(awaiting.reduce((a, c) => a + c.amount, 0)), 'warn'],
        ['POD recorded', cs.filter((c) => c.pod).length, 'ok'],
        ['Outstanding after POD', money(s.outstandingAmount), ''],
      ].map(([k, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${k}</span></div>`).join('');
      $('podList').innerHTML = awaiting.length ? consTable(awaiting)
        : '<div class="empty"><h3>All caught up 🎉</h3><p>Every consignment has proof of delivery. Chase the money in <a href="/payments">Payments</a>.</p></div>';
      $('podDone').innerHTML = done.length ? consTable(done) : '<p class="mut">No POD recorded yet.</p>';
    } catch (e) { loadError(e, load); }
  }
  $('refreshBtn').addEventListener('click', load);
  window.LR.state.onRefresh = load;
  load();
})();
