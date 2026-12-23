'use strict';
/* Dashboard module (/dashboard) — control tower. */
(function () {
  const { $, esc, money, dstr, badge, pipeline, consTable, api, seed, exportCsv, shareSummary, loadError } = window.LR;
  async function load() {
    try {
      const main = await api('/api/consignments');
      const s = main.summary, cs = main.consignments;
      window.LR.state.consignments = cs; window.LR.state.summary = s;
      $('kpis').innerHTML = [
        ['Consignments', s.total, ''], ['In transit', s.inTransit, ''], ['Awaiting POD', s.awaitingPod, 'warn'],
        ['Due soon', s.dueSoon, 'warn'], ['Overdue', s.overdue, 'bad'],
        ['Outstanding', money(s.outstandingAmount), 'warn'], ['Overdue amount', money(s.overdueAmount), 'bad'],
        ['Collected', money(s.collectedAmount), 'ok'], ['Document alerts', s.ewayAlerts.length, s.ewayAlerts.length ? 'bad' : 'ok'],
      ].map(([k, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${k}</span></div>`).join('');
      $('pipeline').innerHTML = pipeline(cs);
      const alerts = [
        ...s.ewayAlerts.map((a) => `<div class="card">⚠️ Document ${badge(a.level)} for <a href="/consignments/${esc(a.consignmentId)}"><b>${esc(a.lrNumber)}</b></a> — ${a.hoursLeft < 0 ? 'expired' : Math.ceil(a.hoursLeft) + 'h left'}</div>`),
        ...cs.filter((c) => c.paymentState.state === 'overdue').map((c) => `<div class="card">💸 <a href="/consignments/${esc(c.id)}"><b>${esc(c.lrNumber)}</b></a> · ${esc(c.buyer)} — ${money(c.amount, c.currency)} is ${c.paymentState.daysOverdue}d overdue (due ${dstr(c.payment.dueDate)}) · <a href="/payments?payment=overdue">chase in Payments</a></div>`),
      ];
      $('alerts').innerHTML = alerts.length ? alerts.join('') : '<div class="card">✅ No document or overdue-payment alerts right now.</div>';
      $('recent').innerHTML = consTable(cs.slice(0, 5));
    } catch (e) { loadError(e, load); }
  }
  $('seedBtn').addEventListener('click', seed);
  $('refreshBtn').addEventListener('click', load);
  $('exportBtn').addEventListener('click', () => exportCsv());
  $('shareBtn').addEventListener('click', shareSummary);
  window.LR.state.onRefresh = load;
  load();
})();
