'use strict';
/* Settings module (/settings) — install, preferences, queue, storage. */
(function () {
  const { $, esc, api, toast, seed, syncQueue, installApp, settings, renderBanners } = window.LR;
  const s = settings();
  if (s.currency) $('setCurrency').value = s.currency;
  if (s.company) $('setCompany').value = s.company;
  $('settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    localStorage.setItem('lrlink-settings', JSON.stringify(
      { currency: $('setCurrency').value, company: $('setCompany').value.trim() }));
    toast('Settings saved on this device.');
  });
  $('installBtn2').addEventListener('click', installApp);
  $('syncBtn').addEventListener('click', syncQueue);
  $('seedBtn').addEventListener('click', seed);
  async function load() {
    renderBanners();
    try {
      const h = await api('/api/health');
      $('healthInfo').innerHTML = `Service <b>${esc(h.service)}</b> · version <b>${esc(h.version)}</b> ·
        architecture <b>${esc(h.architecture || 'multi-page')}</b> · wedge <b>${esc(h.wedge)}</b> ·
        modules: ${h.routes.map((r) => `<a href="${esc(r)}">${esc(r)}</a>`).join(' · ')}`;
    } catch (e) { $('healthInfo').textContent = 'Service check failed: ' + e.message; }
  }
  window.LR.state.onRefresh = load;
  load();
})();
