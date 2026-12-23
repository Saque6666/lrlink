'use strict';
/* Settings module (/settings) — company, defaults, notifications,
   appearance, install, queue, storage honesty, export, danger zone. */
(function () {
  const { $, esc, api, toast, seed, syncQueue, installApp, settings, saveSettings,
    profile, renderBanners, exportCsv, confirmDialog, showOnboarding, refreshNotifications } = window.LR;
  const s = settings();
  const set = (id, v) => { if (v != null && $(id)) $(id).value = v; };
  set('setCompany', s.company); set('setCompanyEmail', s.companyEmail);
  set('setCompanyPhone', s.companyPhone); set('setTimezone', s.timezone);
  set('setAddress', s.address); set('setCurrency', s.currency || 'USD');
  set('setTerms', s.paymentTermsDays ?? 15); set('setPriority', s.priority || 'standard');
  set('setTheme', s.theme || 'system');
  for (const [id, key] of [['notifyOverdue', 'notifyOverdue'], ['notifyDueSoon', 'notifyDueSoon'],
    ['notifyDocument', 'notifyDocument'], ['notifyPod', 'notifyPod']])
    $(id).checked = s[key] !== false;

  $('companyForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings({ company: $('setCompany').value.trim(), companyEmail: $('setCompanyEmail').value.trim(),
      companyPhone: $('setCompanyPhone').value.trim(), timezone: $('setTimezone').value.trim(),
      address: $('setAddress').value.trim() });
    toast('Company profile saved on this device.');
  });
  $('defaultsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings({ currency: $('setCurrency').value,
      paymentTermsDays: Number($('setTerms').value || 15), priority: $('setPriority').value });
    toast('Defaults saved — new consignments will use them.');
  });
  $('notifyForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings({ notifyOverdue: $('notifyOverdue').checked, notifyDueSoon: $('notifyDueSoon').checked,
      notifyDocument: $('notifyDocument').checked, notifyPod: $('notifyPod').checked });
    refreshNotifications();
    toast('Notification preferences saved.');
  });
  $('appearanceForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const theme = $('setTheme').value;
    saveSettings({ theme });
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    toast('Appearance saved.');
  });
  $('installBtn2').addEventListener('click', installApp);
  $('syncBtn').addEventListener('click', syncQueue);
  $('seedBtn').addEventListener('click', seed);
  $('exportCsvBtn').addEventListener('click', () => exportCsv());
  $('replayTourBtn').addEventListener('click', () => showOnboarding(true));
  $('exportSettingsBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ settings: settings(), profile: profile(),
      exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'lrlink-settings.json';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Settings & profile exported as JSON.');
  });
  $('clearLocalBtn').addEventListener('click', async () => {
    const ok = await confirmDialog('Clear local data?',
      'This removes your profile, settings, notification read-state and offline queue from this browser. Server consignments are not deleted.');
    if (!ok) return;
    for (const k of Object.keys(localStorage))
      if (k.startsWith('lrlink-')) localStorage.removeItem(k);
    toast('Local data cleared on this device.');
    setTimeout(() => location.reload(), 600);
  });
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
