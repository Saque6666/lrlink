'use strict';
/* New consignment module (/consignments/new). */
(function () {
  const { $, esc, write, toast, settings } = window.LR;
  const form = $('createForm');
  const s = settings();
  if (s.currency) form.elements.currency.value = s.currency;
  if (s.company) form.elements.shipper.value = s.company;
  if (s.paymentTermsDays != null) form.elements.paymentTermsDays.value = s.paymentTermsDays;
  if (s.priority) form.elements.priority.value = s.priority;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    d.amount = Number(d.amount); d.paymentTermsDays = Number(d.paymentTermsDays || 15);
    if (d.packages) d.packages = Number(d.packages); else delete d.packages;
    if (d.weightKg) d.weightKg = Number(d.weightKg); else delete d.weightKg;
    if (d.expectedDeliveryAt) d.expectedDeliveryAt = new Date(d.expectedDeliveryAt).toISOString(); else delete d.expectedDeliveryAt;
    if (d.docNumber || d.docDistanceKm) d.ewayBill = { number: d.docNumber || undefined, distanceKm: d.docDistanceKm ? Number(d.docDistanceKm) : undefined };
    delete d.docNumber; delete d.docDistanceKm;
    Object.keys(d).forEach((k) => { if (d[k] === '') delete d[k]; });
    try {
      const r = await write('/api/consignments', d, `Create consignment ${d.lrNumber}`);
      if (r.queued) {
        $('createOut').innerHTML = '<div class="card">📴 Saved on this device and queued — it will be created automatically when you reconnect. <a href="/settings">Review queue</a></div>';
      } else {
        window.LR.state.consignments = [r];
        $('createOut').innerHTML = `<div class="card">✅ Created <b>${esc(r.lrNumber)}</b> (${esc(r.origin)} → ${esc(r.destination)}).<br>
          Driver link (no app, milestones only):<br>
          <input readonly style="width:100%" value="${esc(r.driverLink)}" onclick="this.select()">
          <div class="rowbtns" style="margin-top:8px">
            <button type="button" id="copyDriver">Copy link</button>
            <button type="button" onclick="LR.messages('${r.id}')">Message templates</button>
            <a class="rowlink" href="/consignments/${esc(r.id)}">Open consignment</a>
            <a class="rowlink" href="/consignments">View consignments</a>
            <a class="rowlink" href="/tracking">Tracking</a>
          </div></div>`;
        $('copyDriver').addEventListener('click', () =>
          navigator.clipboard.writeText(r.driverLink).then(() => toast('Driver link copied')));
        form.reset();
        if (s.currency) form.elements.currency.value = s.currency;
        if (s.company) form.elements.shipper.value = s.company;
  if (s.paymentTermsDays != null) form.elements.paymentTermsDays.value = s.paymentTermsDays;
  if (s.priority) form.elements.priority.value = s.priority;
        $('createOut').scrollIntoView({ behavior: 'smooth' });
      }
    } catch (err) { toast(err.message); }
  });
})();
