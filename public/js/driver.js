'use strict';
/* Driver links module (/driver) — explainer + open-a-link. */
(function () {
  const { $, toast } = window.LR;
  $('driverOpenForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('driverLinkInput').value.trim();
    if (!raw) return;
    const m = raw.match(/\/(?:driver|d)\/([A-Za-z0-9_-]+)/);
    const token = m ? m[1] : (/^[A-Za-z0-9_-]{10,}$/.test(raw) ? raw : null);
    if (!token) { toast('That does not look like a driver link or token.'); return; }
    location.href = '/driver/' + encodeURIComponent(token);
  });
})();
