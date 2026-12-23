'use strict';
/* Landing page (/) — legacy v2 hash links (#payments etc.) redirect to
   their v3 module routes; hero stats come from the live summary. */
(function () {
  const LEGACY = { dashboard: '/dashboard', consignments: '/consignments', create: '/consignments/new',
    tracking: '/tracking', pod: '/pod', payments: '/payments', customers: '/customers',
    reports: '/reports', settings: '/settings' };
  const hash = (location.hash || '').slice(1);
  if (LEGACY[hash]) { location.replace(LEGACY[hash]); return; }
  const { $, money, api, seed } = window.LR;
  $('seedBtn').addEventListener('click', seed);
  async function load() {
    try {
      const { summary: s } = await api('/api/consignments');
      window.LR.state.summary = s;
      $('heroStats').innerHTML = [
        ['Consignments tracked', s.total], ['In transit', s.inTransit],
        ['Awaiting POD', s.awaitingPod], ['Outstanding', money(s.outstandingAmount)],
        ['Collected', money(s.collectedAmount)],
      ].map(([k, v]) => `<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
    } catch { $('heroStats').innerHTML = '<div class="kpi"><b>—</b><span>Workspace unavailable offline</span></div>'; }
  }
  window.LR.state.onRefresh = load;
  load();
})();
