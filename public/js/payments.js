'use strict';
/* Payments / Receivables module (/payments) — aging, chase list,
   printable statement, paid history. Filter state lives in the URL. */
(function () {
  const { $, esc, money, dstr, consTable, api, exportCsv, shareSummary, settings, loadError } = window.LR;
  const sel = $('fPayment');
  sel.value = new URLSearchParams(location.search).get('payment') || '';
  async function load() {
    const f = sel.value;
    history.replaceState(null, '', '/payments' + (f ? '?payment=' + f : ''));
    const company = settings().company;
    $('statementHead').innerHTML = `<h1>${esc(company || 'LRLink')} — Receivables statement</h1>
      <p>Generated ${dstr(new Date().toISOString())} · POD-to-payment receivables</p>`;
    try {
      const main = await api('/api/consignments?sort=due');
      const cs = main.consignments, s = main.summary;
      window.LR.state.consignments = cs; window.LR.state.summary = s;
      $('payKpis').innerHTML = [
        ['Outstanding', money(s.outstandingAmount), 'warn'], ['Overdue', `${s.overdue} · ${money(s.overdueAmount)}`, 'bad'],
        ['Due soon', s.dueSoon, 'warn'], ['Collected', money(s.collectedAmount), 'ok'],
        ['Awaiting POD', s.awaitingPod, ''],
      ].map(([k, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${k}</span></div>`).join('');
      $('aging').innerHTML = `<div class="card"><h3>Receivables aging (overdue)</h3>${
        Object.entries(s.aging).map(([k, v]) =>
          `<div class="bar"><span>${k}</span><i style="width:${s.overdueAmount ? Math.max(2, v / s.overdueAmount * 100) : 2}%"></i><b>${money(v)}</b></div>`).join('')}</div>`;
      let rows, title;
      if (f === 'paid') { rows = cs.filter((c) => c.payment.paidAt); title = 'Paid history'; }
      else if (f) { rows = cs.filter((c) => c.paymentState.state === f); title = f.replace('_', ' ') + ' receivables'; }
      else { rows = cs.filter((c) => c.pod && !c.payment.paidAt); title = 'Open receivables'; }
      $('recvTitle').textContent = title[0].toUpperCase() + title.slice(1);
      $('paymentsList').innerHTML = rows.length ? consTable(rows)
        : '<div class="empty"><h3>No open receivables</h3><p>Record a proof of delivery and the payment clock starts here automatically.</p><a class="btn" href="/pod">Go to POD</a></div>';
    } catch (e) { loadError(e, load); }
  }
  sel.addEventListener('input', load);
  $('exportBtn').addEventListener('click', () => exportCsv({ payment: sel.value, sort: 'due' }));
  $('shareBtn').addEventListener('click', shareSummary);
  $('refreshBtn').addEventListener('click', load);
  window.LR.state.onRefresh = load;
  load();
})();
