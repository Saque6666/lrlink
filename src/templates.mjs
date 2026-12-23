// WhatsApp message templates — Tamil + English.
// LRLink never sends these itself in the concierge pilot: the operator
// copies them (or taps the wa.me link) and sends from the business number
// only to people who have opted in / are party to the consignment.
// Driver link = milestones only. Never promise live GPS.

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const dateIN = (iso) => iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '-';

export function waLink(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '');
  const withCc = digits.length === 10 ? `91${digits}` : digits;
  if (!withCc) return null;
  return `https://wa.me/${withCc}?text=${encodeURIComponent(text)}`;
}

export const templates = {
  driverLink: (c, link) => ({
    en: `Vanakkam ${c.driverName || 'driver'}, this is for LR ${c.lrNumber} (${c.origin} → ${c.destination}, vehicle ${c.vehicleNumber || '-'}). No app needed. Please tap this link and update each stage: dispatched / in transit / out for delivery / delivered + POD photo.\n${link}\nThis link shows milestones only — no live GPS tracking.`,
    ta: `வணக்கம் ${c.driverName || 'டிரைவர்'}, LR ${c.lrNumber} (${c.origin} → ${c.destination}, வண்டி ${c.vehicleNumber || '-'}) க்கான இணைப்பு இது. ஆப் தேவையில்லை. இந்த லிங்கைத் தட்டி ஒவ்வொரு நிலையையும் புதுப்பிக்கவும்: அனுப்பப்பட்டது / பயணத்தில் / டெலிவரிக்கு வெளியே / டெலிவரி + POD புகைப்படம்.\n${link}\nஇது நிலைகளை மட்டும் காட்டும் — நேரடி GPS கண்காணிப்பு இல்லை.`,
  }),

  dispatchedToBuyer: (c) => ({
    en: `Your consignment LR ${c.lrNumber} (${c.goods || 'goods'}) has been dispatched from ${c.origin} to ${c.destination} via ${c.transporter || 'our transporter'}, vehicle ${c.vehicleNumber || '-'}. We will share delivery + POD updates here.`,
    ta: `உங்கள் சரக்கு LR ${c.lrNumber} (${c.goods || 'சரக்கு'}) ${c.origin}-இல் இருந்து ${c.destination}-க்கு ${c.transporter || 'எங்கள் டிரான்ஸ்போர்ட்டர்'} மூலம், வண்டி ${c.vehicleNumber || '-'} இல் அனுப்பப்பட்டுள்ளது. டெலிவரி + POD தகவலை இங்கே பகிர்வோம்.`,
  }),

  podRequest: (c) => ({
    en: `LR ${c.lrNumber} is out for delivery to ${c.destination}. On delivery, please share the signed POD / receiver name + photo here so payment can be released without delay.`,
    ta: `LR ${c.lrNumber} ${c.destination}-க்கு டெலிவரிக்கு வெளியே உள்ளது. டெலிவரி ஆனதும் கையொப்பமிட்ட POD / பெறுபவர் பெயர் + புகைப்படத்தை இங்கே பகிரவும்; அப்போதுதான் பணம் தாமதமின்றி விடுவிக்கப்படும்.`,
  }),

  podReceivedPaymentDue: (c) => ({
    en: `POD received for LR ${c.lrNumber} (invoice ${c.invoiceNumber || '-'}), received by ${c.pod?.receiverName || '-'} on ${dateIN(c.pod?.receivedAt)}. Amount ${inr(c.amount)} is due by ${dateIN(c.payment?.dueDate)} (${c.paymentTermsDays} days from POD). Please confirm payment date.`,
    ta: `LR ${c.lrNumber} (இன்வாய்ஸ் ${c.invoiceNumber || '-'}) க்கான POD கிடைத்தது — ${c.pod?.receiverName || '-'} ${dateIN(c.pod?.receivedAt)} அன்று பெற்றார். ${inr(c.amount)} தொகை ${dateIN(c.payment?.dueDate)}-க்குள் (POD-இல் இருந்து ${c.paymentTermsDays} நாட்கள்) செலுத்த வேண்டும். பணம் செலுத்தும் தேதியை உறுதிப்படுத்தவும்.`,
  }),

  paymentReminder: (c, daysOverdue = 0) => ({
    en: daysOverdue > 0
      ? `Reminder: ${inr(c.amount)} for LR ${c.lrNumber} / invoice ${c.invoiceNumber || '-'} was due on ${dateIN(c.payment?.dueDate)} (${daysOverdue} day(s) overdue). POD was received on ${dateIN(c.pod?.receivedAt)}. Please release payment or share the confirmed date today.`
      : `Reminder: ${inr(c.amount)} for LR ${c.lrNumber} / invoice ${c.invoiceNumber || '-'} is due on ${dateIN(c.payment?.dueDate)}. POD was received on ${dateIN(c.pod?.receivedAt)}. Please plan payment on time.`,
    ta: daysOverdue > 0
      ? `நினைவூட்டல்: LR ${c.lrNumber} / இன்வாய்ஸ் ${c.invoiceNumber || '-'} க்கான ${inr(c.amount)} ${dateIN(c.payment?.dueDate)} அன்று செலுத்த வேண்டியது (${daysOverdue} நாள் தாமதம்). POD ${dateIN(c.pod?.receivedAt)} அன்று கிடைத்தது. இன்றே பணத்தை விடுவிக்கவும் அல்லது உறுதியான தேதியைச் சொல்லவும்.`
      : `நினைவூட்டல்: LR ${c.lrNumber} / இன்வாய்ஸ் ${c.invoiceNumber || '-'} க்கான ${inr(c.amount)} ${dateIN(c.payment?.dueDate)} அன்று செலுத்த வேண்டும். POD ${dateIN(c.pod?.receivedAt)} அன்று கிடைத்தது. நேரத்தில் பணம் செலுத்த திட்டமிடவும்.`,
  }),

  ewayExpiry: (c, hoursLeft) => ({
    en: hoursLeft < 0
      ? `URGENT: E-way bill ${c.ewayBill?.number || '-'} for LR ${c.lrNumber} expired on ${dateIN(c.ewayBill?.expiresAt)}. Do not move the vehicle until it is extended/valid — check the official e-way bill portal.`
      : `Alert: E-way bill ${c.ewayBill?.number || '-'} for LR ${c.lrNumber} (${c.origin} → ${c.destination}) expires in about ${Math.ceil(hoursLeft)} hour(s), on ${dateIN(c.ewayBill?.expiresAt)}. Please plan delivery / extension now — verify on the official e-way bill portal.`,
    ta: hoursLeft < 0
      ? `அவசரம்: LR ${c.lrNumber} க்கான இ-வே பில் ${c.ewayBill?.number || '-'} ${dateIN(c.ewayBill?.expiresAt)} அன்று காலாவதியானது. நீட்டிக்கப்படும்/செல்லுபடியாகும் வரை வண்டியை நகர்த்தாதீர்கள் — அதிகாரப்பூர்வ இ-வே பில் போர்ட்டலில் சரிபார்க்கவும்.`
      : `எச்சரிக்கை: LR ${c.lrNumber} (${c.origin} → ${c.destination}) க்கான இ-வே பில் ${c.ewayBill?.number || '-'} சுமார் ${Math.ceil(hoursLeft)} மணி நேரத்தில், ${dateIN(c.ewayBill?.expiresAt)} அன்று காலாவதியாகும். டெலிவரி / நீட்டிப்பை இப்போதே திட்டமிடவும் — அதிகாரப்பூர்வ போர்ட்டலில் சரிபார்க்கவும்.`,
  }),
};

export function renderAll(c, { driverLinkUrl = '', daysOverdue = 0, hoursLeft = 24 } = {}) {
  return {
    driverLink: templates.driverLink(c, driverLinkUrl),
    dispatchedToBuyer: templates.dispatchedToBuyer(c),
    podRequest: templates.podRequest(c),
    podReceivedPaymentDue: templates.podReceivedPaymentDue(c),
    paymentReminder: templates.paymentReminder(c, daysOverdue),
    ewayExpiry: templates.ewayExpiry(c, hoursLeft),
  };
}
