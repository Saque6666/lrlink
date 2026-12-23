'use strict';
/* Contact — honest draft-and-copy; no fake inbox backend. */
(function () {
  const { $, esc, toast } = window.LR;
  try {
    const draft = JSON.parse(localStorage.getItem('lrlink-contact-draft') || 'null');
    if (draft) for (const [k, v] of Object.entries(draft))
      if ($('contactForm').elements[k]) $('contactForm').elements[k].value = v;
  } catch {}
  $('contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    localStorage.setItem('lrlink-contact-draft', JSON.stringify(d));
    const text = `[${d.topic}] ${d.name ? 'From ' + d.name + '\n' : ''}${d.message}`;
    $('contactOut').innerHTML = `<div class="card"><h3>Your draft</h3><pre>${esc(text)}</pre>
      <div class="toolbar"><button class="btn" type="button" id="copyDraft">Copy message</button>
      <a class="btn ghost" href="https://github.com/Saque6666/lrlink/issues/new" target="_blank" rel="noopener">Open GitHub issue</a></div>
      <p class="mut">Saved as a draft on this device. Nothing was sent — paste it where you want it to go.</p></div>`;
    $('copyDraft').addEventListener('click', () =>
      navigator.clipboard.writeText(text).then(() => toast('Message copied — paste it into GitHub or email.')));
  });
})();
