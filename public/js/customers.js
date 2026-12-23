'use strict';
/* Customers module (/customers). */
(function () {
  const { $, esc, money, api, loadError } = window.LR;
  let customers = [];
  function render() {
    const q = $('custQ').value.trim().toLowerCase();
    const rows = customers.filter((c) => !q || c.name.toLowerCase().includes(q));
    $('customersList').innerHTML = rows.length
      ? `<table><thead><tr><th>Customer</th><th>Consignments</th><th>Invoiced</th><th>Outstanding</th><th>Overdue</th><th>Paid</th></tr></thead><tbody>` +
        rows.map((c) => `<tr><td><a href="/consignments?q=${encodeURIComponent(c.name)}"><b>${esc(c.name)}</b></a><br><span class="mut">${esc(c.phone || '')}</span></td><td>${c.consignments}</td><td>${money(c.invoiced)}</td><td>${money(c.outstanding)}</td><td>${c.overdue ? `<b style="color:var(--bad)">${money(c.overdue)}</b>` : money(0)}</td><td>${money(c.paid)}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="empty"><h3>No customers yet</h3><p>Customers appear here automatically from consignments.</p><a class="btn" href="/consignments/new">Create consignment</a></div>';
  }
  async function load() {
    try {
      const j = await api('/api/customers');
      customers = j.customers;
      $('custKpis').innerHTML = [
        ['Customers', customers.length], ['Invoiced', money(customers.reduce((a, c) => a + c.invoiced, 0))],
        ['Outstanding', money(customers.reduce((a, c) => a + c.outstanding, 0))],
        ['Overdue', money(customers.reduce((a, c) => a + c.overdue, 0))],
      ].map(([k, v]) => `<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
      render();
    } catch (e) { loadError(e, load); }
  }
  $('custQ').addEventListener('input', render);
  $('refreshBtn').addEventListener('click', load);
  window.LR.state.onRefresh = load;
  load();
})();
