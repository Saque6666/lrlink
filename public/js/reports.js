'use strict';
/* Reports / Analytics module (/reports). */
(function () {
  const { $, money, bars, api, exportCsv, loadError } = window.LR;
  async function load() {
    try {
      const a = await api('/api/analytics');
      $('reports').innerHTML = `
        <div class="kpis">
          <div class="kpi"><b>${money(a.invoiced)}</b><span>Invoiced</span></div>
          <div class="kpi ok"><b>${money(a.collected)}</b><span>Collected (${a.collectionRate}%)</span></div>
          <div class="kpi warn"><b>${money(a.summary.outstandingAmount)}</b><span>Outstanding</span></div>
          <div class="kpi bad"><b>${money(a.summary.overdueAmount)}</b><span>Overdue (${a.summary.overdue})</span></div>
          <div class="kpi"><b>${a.avgDaysPodToPayment ?? '—'}</b><span>Avg days POD → payment</span></div>
          <div class="kpi"><b>${a.avgDaysToPod ?? '—'}</b><span>Avg days to POD</span></div>
        </div>
        <div class="card"><h3>Pipeline by status</h3>${bars(Object.entries(a.byStatus).map(([name, value]) => ({ name, value })))}</div>
        <div class="card"><h3>Receivables aging (overdue)</h3>${bars(Object.entries(a.summary.aging).map(([name, value]) => ({ name, value })), (v) => money(v))}</div>
        <div class="card"><h3>Top routes</h3>${bars(a.topRoutes)}</div>
        <div class="card"><h3>Top customers by invoiced value</h3>${bars(a.topCustomers, (v) => money(v))}</div>
        <div class="card"><h3>Consignments by month</h3>${bars(a.byMonth.map((m) => ({ name: m.month, value: m.count })))}</div>
        <p class="mut">Amounts aggregate across currencies as entered — filter the <a href="/consignments">register</a> or export CSV for per-currency accounting.</p>`;
    } catch (e) { loadError(e, load); }
  }
  $('exportBtn').addEventListener('click', () => exportCsv());
  $('refreshBtn').addEventListener('click', load);
  window.LR.state.onRefresh = load;
  load();
})();
