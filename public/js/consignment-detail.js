'use strict';
/* Consignment detail module (/consignments/:id) — full record, milestone
   timeline, POD/payment/document panels, driver link, actions. */
(function () {
  const { $, esc, money, dstr, dtstr, label, badge, api, toast, loadError } = window.LR;
  const id = decodeURIComponent(location.pathname.split('/consignments/')[1] || '');
  const STAGES = ['created', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered'];
  async function load() {
    if (!id || id === '_detail') {
      $('detail').innerHTML = `<div class="empty"><h3>Pick a consignment</h3>
        <p>Open one from the register to see its timeline, POD and payment state.</p>
        <a class="btn" href="/consignments">Go to consignments</a></div>`;
      return;
    }
    try {
      const c = await api(`/api/consignments/${encodeURIComponent(id)}`);
      window.LR.state.consignments = [c];
      document.title = `${c.lrNumber} · Consignments · LRLink`;
      const crumb = $('crumbCurrent'); if (crumb) crumb.textContent = c.lrNumber;
      const idx = STAGES.indexOf(c.status);
      const stepper = STAGES.map((s, i) =>
        `<div class="${i <= idx ? 'done' : ''}"><b>${i <= idx ? '✓' : i + 1}</b><span>${label(s)}</span></div>`).join('');
      const timeline = [...c.milestones].reverse().map((m) =>
        `<tr><td>${badge(m.status)}</td><td>${dtstr(m.at)}</td><td>${esc(label(m.by))}</td><td>${esc(m.note || '')}</td></tr>`).join('');
      $('detail').innerHTML = `
      <h2>${esc(c.lrNumber)} ${c.priority !== 'standard' ? badge(c.priority) : ''} ${badge(c.status)} ${badge(c.paymentState.state)}</h2>
      <p class="mut">${esc(c.origin)} → ${esc(c.destination)} · ${esc(c.shipper)} → ${esc(c.buyer)} ·
        invoice ${esc(c.invoiceNumber || '—')} · created ${dstr(c.createdAt)}</p>
      <div class="toolbar">
        <button class="btn ghost" type="button" onclick="LR.openMilestone('${c.id}')">Update milestone</button>
        ${c.pod ? '' : `<button class="btn" type="button" onclick="LR.openPod('${c.id}')">Record POD</button>`}
        ${c.pod && !c.payment.paidAt ? `<button class="btn" type="button" onclick="LR.openPaid('${c.id}')">Mark paid</button>` : ''}
        <button class="btn ghost" type="button" onclick="LR.messages('${c.id}')">Message templates</button>
        <a class="btn ghost" href="/tracking">Tracking</a>
        <a class="btn ghost" href="/payments">Payments</a>
      </div>
      <div class="stepper">${stepper}</div>
      <div class="kpis">
        <div class="kpi"><b>${money(c.amount, c.currency)}</b><span>Invoice amount (${esc(c.currency)})</span></div>
        <div class="kpi ${c.paymentState.state === 'overdue' ? 'bad' : c.payment.paidAt ? 'ok' : 'warn'}"><b>${esc(label(c.paymentState.state))}</b>
          <span>${c.payment.paidAt ? 'paid ' + dstr(c.payment.paidAt) : c.payment.dueDate ? 'due ' + dstr(c.payment.dueDate) : 'payment clock starts at POD'}</span></div>
        <div class="kpi"><b>${c.pod ? esc(c.pod.receiverName) : '—'}</b><span>${c.pod ? 'POD ' + dstr(c.pod.receivedAt) + ' · ' + esc(c.pod.condition) : 'POD not recorded yet'}</span></div>
        <div class="kpi"><b>${esc(c.vehicleNumber || '—')}</b><span>${esc(c.driverName || 'driver not named')}${c.transporter ? ' · ' + esc(c.transporter) : ''}</span></div>
      </div>
      <div class="card"><h3>Driver link</h3>
        <p class="mut">No-app milestone + POD link, trip-limited, expires ${dstr(c.driverTokenExpiresAt)}. Milestones only — no live GPS.</p>
        <input readonly style="width:100%" value="${esc(c.driverLink)}" onclick="this.select()">
        <div class="rowbtns" style="margin-top:8px">
          <button type="button" id="copyDriver">Copy link</button>
          <a class="rowlink" href="${esc(c.driverLink)}" target="_blank" rel="noopener">Open driver page</a>
        </div></div>
      <div class="card"><h3>Load details</h3>
        <table><tbody>
          <tr><th>Goods</th><td>${esc(c.goods || '—')}</td><th>Packages / weight</th><td>${c.packages ?? '—'} / ${c.weightKg ? c.weightKg + ' kg' : '—'}</td></tr>
          <tr><th>Expected delivery</th><td>${dtstr(c.expectedDeliveryAt)}</td><th>Payment terms</th><td>${c.paymentTermsDays} days from POD</td></tr>
          <tr><th>Customer phone</th><td>${esc(c.buyerPhone || '—')}</td><th>Driver phone</th><td>${esc(c.driverPhone || '—')}</td></tr>
          <tr><th>Reference</th><td>${esc(c.reference || '—')}</td><th>Notes</th><td>${esc(c.notes || '—')}</td></tr>
          <tr><th>Transport document</th><td colspan="3">${c.ewayBill
            ? `${esc(c.ewayBill.number || 'document')} · expires ${dtstr(c.ewayBill.expiresAt)} ${badge(c.ewayAlert?.level || 'delivered')} <span class="mut">(${esc(c.ewayBill.source || '')})</span>`
            : '—'}</td></tr>
          ${c.pod ? `<tr><th>Proof of delivery</th><td colspan="3">Received by ${esc(c.pod.receiverName)} · ${dtstr(c.pod.receivedAt)} · condition ${esc(c.pod.condition)}${c.pod.photoRef ? ' · photo ref ' + esc(c.pod.photoRef) : ''}${c.pod.remarks ? ' · ' + esc(c.pod.remarks) : ''} · recorded by ${esc(label(c.pod.recordedBy))}</td></tr>` : ''}
          ${c.payment.paidAt ? `<tr><th>Payment</th><td colspan="3">${money(c.payment.paidAmount ?? c.amount, c.currency)} · ${dstr(c.payment.paidAt)} · ref ${esc(c.payment.reference || '—')}</td></tr>` : ''}
        </tbody></table></div>
      <div class="card"><h3>Milestone timeline</h3>
        <table><thead><tr><th>Status</th><th>When</th><th>By</th><th>Note</th></tr></thead><tbody>${timeline}</tbody></table></div>`;
      $('copyDriver').addEventListener('click', () =>
        navigator.clipboard.writeText(c.driverLink).then(() => toast('Driver link copied')));
    } catch (e) {
      $('detail').innerHTML = `<div class="errorbox"><h3>Consignment not found</h3><p>${esc(e.message)}</p>
        <p><a class="btn" href="/consignments">Back to consignments</a></p></div>`;
    }
  }
  window.LR.state.onRefresh = load;
  load();
})();
