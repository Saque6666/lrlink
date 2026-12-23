'use strict';
/* Profile — local operator profile (no account sign-in yet, labelled). */
(function () {
  const { $, toast, profile, saveProfile, initials, settings, showOnboarding } = window.LR;
  const form = $('profileForm');
  function render() {
    const p = profile();
    for (const k of ['name', 'role', 'company', 'email', 'phone', 'timezone'])
      if (form.elements[k]) form.elements[k].value = p[k] || (k === 'role' ? 'Operator' : '');
    $('profileAvatar').textContent = initials(p.name);
    $('profileDisplayName').textContent = p.name || 'Operator';
    $('profileDisplaySub').textContent =
      [p.role, p.company].filter(Boolean).join(' · ') || 'Local profile · no account sign-in yet';
    const fields = ['name', 'company', 'email', 'phone', 'timezone'];
    const done = fields.filter((k) => p[k]).length;
    $('profileProgress').style.width = Math.round(done / fields.length * 100) + '%';
    $('profileProgressText').textContent = `Profile ${done}/${fields.length} complete — stored only on this device.`;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    Object.keys(d).forEach((k) => { d[k] = String(d[k] || '').trim(); });
    saveProfile(d);
    // Company doubles as the workspace default for new consignments/statements.
    const s = settings(); s.company = d.company || s.company || '';
    localStorage.setItem('lrlink-settings', JSON.stringify(s));
    render(); toast('Profile saved on this device.');
  });
  $('replayTour').addEventListener('click', () => showOnboarding(true));
  $('exportProfile').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ profile: profile(), settings: settings(),
      exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'lrlink-profile-settings.json';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Profile & settings exported as JSON.');
  });
  render();
})();
