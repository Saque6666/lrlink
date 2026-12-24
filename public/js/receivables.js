'use strict';
/* Verified Receivables (/receivables) — score, blockers, routing,
   record ExportDoc document check / buyer acceptance / dispute. */
(function () {
  const { $, esc, money, badge, api, write, toast, loadError, seed } = window.LR;
  const sel = $('fRoute');
  sel.value = new URLSearchParams(location.search).get('route') || '';
  let rows = [];
  const bar = (score) => `<div class="bar"><span>${score}/100</span><i style="width:${Math.max(2, score)}%"></i><b>${score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'D'}</b></div>`;
  function render() {
    const f = sel.value;
    history.replaceState(null, '', '/receivables' + (f ? '?route=' + f : ''));
    const shown = f ? rows.filter((r) => r.verified.route === f) : rows;
    $('vrList').innerHTML = shown.length ? shown.map(({ consignment: c, verified: v }) => `
      <article class="card">
        <h3><a href="/consignments/${esc(c.id)}">${esc(c.lrNumber)}</a> · ${esc(c.buyer)} · ${money(c.amount, c.currency)} ${badge(v.routeLabel)}</h3>
        ${bar(v.score)}
        <p>${v.parts.map((p) => `${p.ok ? '✅' : '⬜'} ${esc(p.label)} ${p.got}/${p.max}`).join(' · ')}</p>
        <p><b>Next:</b> ${esc(v.nextAction)}</p>
        ${v.blockers.length ? `<p class="mut">Blockers: ${v.blockers.map(esc).join('; ')}</p>` : '<p>Evidence pack complete.</p>'}
        <div class="toolbar">
          <button class="btn ghost" data-act="doc" data-id="${esc(c.id)}">Record document check</button>
          <button class="btn ghost" data-act="accept" data-id="${esc(c.id)}">Buyer accepted</button>
          <button class="btn ghost" data-act="dispute" data-id="${esc(c.id)}">${c.dispute && c.dispute.open ? 'Resolve dispute' : 'Open dispute'}</button>
        </div>
      </article>`).join('')
      : '<div class="empty"><h3>No receivables here yet</h3><p>Create a consignment, record POD, run the document check, get buyer acceptance — then it can become finance-ready.</p><a class="btn" href="/consignments/new">New consignment</a></div>';
    document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act, b.dataset.id)));
  }
  async function act(kind, id) {
    try {
      if (kind === 'doc') {
        const score = Number(prompt('ExportDoc document-check score (0-100)?', '100'));
        if (!Number.isFinite(score)) return;
        const errors = Number(prompt('Document errors count?', score >= 80 ? '0' : '1')) || 0;
        await write(`/api/consignments/${id}/document-check`, { score, errors, source: 'ExportDoc Copilot' });
      } else if (kind === 'accept') {
        await write(`/api/consignments/${id}/buyer-accept`, {});
      } else {
        const row = rows.find((r) => r.consignment.id === id);
        if (row && row.consignment.dispute && row.consignment.dispute.open) await write(`/api/consignments/${id}/dispute`, { open: false });
        else { const reason = prompt('Dispute reason?'); if (!reason) return; await write(`/api/consignments/${id}/dispute`, { open: true, reason }); }
      }
      toast('Verified receivable updated'); load();
    } catch (e) { toast(e.message || 'Update failed'); }
  }
  async function load() {
    try {
      const d = await api('/api/receivables');
      rows = d.receivables; const s = d.summary;
      $('vrKpis').innerHTML = [
        ['Finance-ready', `${s.financeReady} · ${money(s.financeReadyAmount)}`, 'ok'],
        ['Nearly ready', s.nearlyReady, 'warn'], ['Blocked', s.blocked, 'bad'],
        ['Average score', s.avgScore + '/100', ''], ['Total', s.total, ''],
      ].map(([k, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${k}</span></div>`).join('');
      render();
    } catch (e) { loadError(e, load); }
  }
  sel.addEventListener('input', render);
  $('refreshBtn').addEventListener('click', load);
  $('seedBtn').addEventListener('click', async () => { await seed(); load(); });
  window.LR.state.onRefresh = load;
  load();
})();
