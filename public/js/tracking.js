'use strict';
/* Tracking module (/tracking) — milestone pipeline + lookup. */
(function () {
  const { $, esc, pipeline, consTable, api, loadError } = window.LR;
  async function load() {
    try {
      const main = await api('/api/consignments');
      const cs = main.consignments;
      window.LR.state.consignments = cs; window.LR.state.summary = main.summary;
      $('pipeline').innerHTML = pipeline(cs);
      const active = cs.filter((c) => c.status !== 'delivered');
      $('trackingList').innerHTML = active.length ? consTable(active)
        : '<div class="empty"><h3>Nothing on the road</h3><p>Dispatched consignments appear here as drivers tap milestones.</p><a class="btn" href="/consignments/new">Create consignment</a></div>';
      const done = cs.filter((c) => c.status === 'delivered');
      $('deliveredList').innerHTML = done.length ? consTable(done.slice(0, 10)) : '<p class="mut">No deliveries yet.</p>';
    } catch (e) { loadError(e, load); }
  }
  $('lookupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = $('lookupQ').value.trim(); if (!q) return;
    try {
      const main = await api('/api/consignments?q=' + encodeURIComponent(q));
      window.LR.state.consignments = main.consignments;
      $('lookupOut').innerHTML = main.consignments.length
        ? `<h3>Lookup: ${esc(q)}</h3>` + consTable(main.consignments)
        : `<div class="empty"><h3>No match for “${esc(q)}”</h3><p>Check the LR number, or browse <a href="/consignments">all consignments</a>.</p></div>`;
    } catch (err) { loadError(err, load); }
  });
  $('refreshBtn').addEventListener('click', load);
  window.LR.state.onRefresh = load;
  load();
})();
