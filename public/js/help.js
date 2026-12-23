'use strict';
/* Help & FAQ — live FAQ search/filter. */
(function () {
  const q = document.getElementById('faqSearch');
  if (!q) return;
  q.addEventListener('input', () => {
    const needle = q.value.trim().toLowerCase();
    let visible = 0;
    document.querySelectorAll('#faq details').forEach((d) => {
      const hit = !needle || d.textContent.toLowerCase().includes(needle);
      d.hidden = !hit;
      if (hit) { visible++; if (needle) d.open = true; }
    });
    document.getElementById('faqEmpty').hidden = visible > 0;
  });
})();
