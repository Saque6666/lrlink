'use strict';
/* Consignments module (/consignments) — server-side search/filter/sort,
   view state mirrored into the URL, CSV export with the same filters. */
(function () {
  const { $, consTable, api, exportCsv, loadError } = window.LR;
  const params = new URLSearchParams(location.search);
  $('q').value = params.get('q') || '';
  $('fStatus').value = params.get('status') || '';
  $('fPayment').value = params.get('payment') || '';
  $('fSort').value = params.get('sort') || 'newest';
  const filters = () => ({ q: $('q').value.trim(), status: $('fStatus').value,
    payment: $('fPayment').value, sort: $('fSort').value });
  let timer;
  async function load() {
    const f = filters();
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v && v !== 'newest')).toString();
    history.replaceState(null, '', '/consignments' + (qs ? '?' + qs : ''));
    try {
      const main = await api('/api/consignments' + (qs ? '?' + qs : ''));
      window.LR.state.consignments = main.consignments; window.LR.state.summary = main.summary;
      $('resultCount').textContent = `${main.consignments.length} of ${main.summary.total} consignments`;
      $('list').innerHTML = consTable(main.consignments);
    } catch (e) { loadError(e, load); }
  }
  ['q', 'fStatus', 'fPayment', 'fSort'].forEach((id) =>
    $(id).addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 200); }));
  $('exportBtn').addEventListener('click', () => exportCsv(filters()));
  window.LR.state.onRefresh = load;
  load();
})();
