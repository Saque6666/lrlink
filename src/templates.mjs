// Message templates (English, international). LRLink never auto-sends:
// the operator copies a message or taps a wa.me link and sends it from
// their own number, only to opted-in parties to the consignment.
// Driver link = milestones only. Never promise live GPS.
const money = (c) => {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: c.currency || 'USD' }).format(Number(c.amount || 0)); }
  catch { return `${c.currency || 'USD'} ${Number(c.amount || 0).toLocaleString('en')}`; }
};
const date = (iso) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-';

export function waLink(phone, text) {
  const digits = String(phone || '').replace(/\D/g, ''); // include country code
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
const both = (en) => ({ en, text: en });

export const templates = {
  driverLink: (c, link) => both(`Hello ${c.driverName || 'driver'}, this is for consignment ${c.lrNumber} (${c.origin} → ${c.destination}, vehicle ${c.vehicleNumber || '-'}). No app needed. Please tap this link and update each stage: dispatched / in transit / out for delivery / delivered + proof of delivery.\n${link}\nThis link shows milestones only — no live GPS tracking.`),
  dispatchedToBuyer: (c) => both(`Your consignment ${c.lrNumber} (${c.goods || 'goods'}) has been dispatched from ${c.origin} to ${c.destination} via ${c.transporter || 'our carrier'}, vehicle ${c.vehicleNumber || '-'}. We will share delivery and proof-of-delivery updates here.`),
  podRequest: (c) => both(`Consignment ${c.lrNumber} is out for delivery to ${c.destination}. On delivery, please share the signed proof of delivery / receiver name + photo here so payment can be released without delay.`),
  podReceivedPaymentDue: (c) => both(`Proof of delivery received for ${c.lrNumber} (invoice ${c.invoiceNumber || '-'}), received by ${c.pod?.receiverName || '-'} on ${date(c.pod?.receivedAt)}. Amount ${money(c)} is due by ${date(c.payment?.dueDate)} (${c.paymentTermsDays} days from proof of delivery). Please confirm the payment date.`),
  paymentReminder: (c, daysOverdue = 0) => both(daysOverdue > 0
    ? `Reminder: ${money(c)} for ${c.lrNumber} / invoice ${c.invoiceNumber || '-'} was due on ${date(c.payment?.dueDate)} (${daysOverdue} day(s) overdue). Proof of delivery was received on ${date(c.pod?.receivedAt)}. Please release payment or share the confirmed date today.`
    : `Reminder: ${money(c)} for ${c.lrNumber} / invoice ${c.invoiceNumber || '-'} is due on ${date(c.payment?.dueDate)}. Proof of delivery was received on ${date(c.pod?.receivedAt)}. Please plan payment on time.`),
  ewayExpiry: (c, hoursLeft) => both(hoursLeft < 0
    ? `URGENT: Transport document ${c.ewayBill?.number || '-'} for ${c.lrNumber} expired on ${date(c.ewayBill?.expiresAt)}. Do not move the vehicle until it is extended/valid — check the official portal for your jurisdiction.`
    : `Alert: Transport document ${c.ewayBill?.number || '-'} for ${c.lrNumber} (${c.origin} → ${c.destination}) expires in about ${Math.ceil(hoursLeft)} hour(s), on ${date(c.ewayBill?.expiresAt)}. Please plan delivery / extension now — verify on the official portal for your jurisdiction.`),
};

export function renderAll(c, { driverLinkUrl = '', daysOverdue = 0, hoursLeft = 24 } = {}) {
  return {
    driverLink: templates.driverLink(c, driverLinkUrl),
    dispatchedToBuyer: templates.dispatchedToBuyer(c),
    podRequest: templates.podRequest(c),
    podReceivedPaymentDue: templates.podReceivedPaymentDue(c),
    paymentReminder: templates.paymentReminder(c, daysOverdue),
    documentExpiry: templates.ewayExpiry(c, hoursLeft),
    ewayExpiry: templates.ewayExpiry(c, hoursLeft),
  };
}
