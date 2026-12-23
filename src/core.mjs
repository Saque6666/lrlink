// LRLink v3 core — pure, zero-dependency, testable.
// Wedge: shipper-side POD-to-payment + document-expiry alerts, for
// freight operators anywhere. Driver link = milestones only, no live GPS.
import { randomBytes, randomUUID } from 'node:crypto';

export const MILESTONES = ['created', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered'];
const DAY = 86400000;

export class ValidationError extends Error {
  constructor(msg) { super(msg); this.code = 'VALIDATION'; }
}
const req = (v, name) => { if (v === undefined || v === null || String(v).trim() === '') throw new ValidationError(`${name} is required`); return String(v).trim(); };
const num = (v, name, { min = 0 } = {}) => { const n = Number(v); if (!Number.isFinite(n) || n < min) throw new ValidationError(`${name} must be a number >= ${min}`); return n; };
const iso = (v, name) => { const d = new Date(v); if (isNaN(d)) throw new ValidationError(`${name} must be a valid date/time`); return d.toISOString(); };

// E-way validity helper: commonly 1 day per 200 km for regular cargo
// (LOGISTICS-PRODUCTS §1.2, secondary source). ALWAYS verify on the
// official portal — this only pre-fills an expiry for the alert.
export function ewayExpiryFromDistance(generatedAt, distanceKm) {
  const days = Math.max(1, Math.ceil(num(distanceKm, 'distanceKm', { min: 1 }) / 200));
  return new Date(new Date(iso(generatedAt, 'ewayBill.generatedAt')).getTime() + days * DAY).toISOString();
}

export function ewayAlert(c, now = new Date()) {
  if (!c.ewayBill?.expiresAt || c.status === 'delivered' || c.pod) return null;
  const hoursLeft = (new Date(c.ewayBill.expiresAt) - now) / 3600000;
  if (hoursLeft < 0) return { level: 'expired', hoursLeft, consignmentId: c.id, lrNumber: c.lrNumber };
  if (hoursLeft <= 6) return { level: 'critical', hoursLeft, consignmentId: c.id, lrNumber: c.lrNumber };
  if (hoursLeft <= 24) return { level: 'warning', hoursLeft, consignmentId: c.id, lrNumber: c.lrNumber };
  return { level: 'ok', hoursLeft, consignmentId: c.id, lrNumber: c.lrNumber };
}

export function paymentState(c, now = new Date()) {
  if (c.payment?.paidAt) return { state: 'paid', daysToDue: null, daysOverdue: 0, outstanding: 0 };
  if (!c.pod || !c.payment?.dueDate) return { state: 'awaiting_pod', daysToDue: null, daysOverdue: 0, outstanding: c.amount };
  const daysToDue = Math.ceil((new Date(c.payment.dueDate) - now) / DAY);
  if (daysToDue < 0) return { state: 'overdue', daysToDue, daysOverdue: -daysToDue, outstanding: c.amount };
  if (daysToDue <= 3) return { state: 'due_soon', daysToDue, daysOverdue: 0, outstanding: c.amount };
  return { state: 'due', daysToDue, daysOverdue: 0, outstanding: c.amount };
}

export class Store {
  constructor() { this.items = new Map(); }
  list() { return [...this.items.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  get(id) { const c = this.items.get(id); if (!c) throw new ValidationError(`consignment not found: ${id}`); return c; }
  byDriverToken(token) {
    const c = this.list().find((x) => x.driverToken === token);
    if (!c) throw new ValidationError('invalid or expired driver link');
    if (c.driverTokenExpiresAt && new Date(c.driverTokenExpiresAt) < new Date()) throw new ValidationError('driver link expired — ask the operator for a new link');
    return c;
  }

  create(input = {}, now = new Date()) {
    const lrNumber = req(input.lrNumber, 'lrNumber');
    if (this.list().some((c) => c.lrNumber === lrNumber && !c.payment?.paidAt))
      throw new ValidationError(`an open consignment already exists for LR ${lrNumber}`);
    let ewayBill = null;
    if (input.ewayBill?.number || input.ewayBill?.expiresAt || input.ewayBill?.distanceKm) {
      const generatedAt = input.ewayBill.generatedAt ? iso(input.ewayBill.generatedAt, 'ewayBill.generatedAt') : now.toISOString();
      ewayBill = {
        number: input.ewayBill.number ? String(input.ewayBill.number).trim() : null,
        generatedAt,
        expiresAt: input.ewayBill.expiresAt ? iso(input.ewayBill.expiresAt, 'ewayBill.expiresAt')
          : ewayExpiryFromDistance(generatedAt, input.ewayBill.distanceKm),
        source: input.ewayBill.expiresAt ? 'operator-entered' : 'estimated 1 day/200km — verify on official portal',
      };
    }
    const c = {
      id: randomUUID(),
      lrNumber,
      invoiceNumber: input.invoiceNumber ? String(input.invoiceNumber).trim() : null,
      shipper: req(input.shipper, 'shipper'),
      buyer: req(input.buyer, 'buyer'),
      buyerPhone: input.buyerPhone || null,
      transporter: input.transporter || null,
      driverName: input.driverName || null,
      driverPhone: input.driverPhone || null,
      vehicleNumber: input.vehicleNumber || null,
      origin: req(input.origin, 'origin'),
      destination: req(input.destination, 'destination'),
      goods: input.goods || null,
      currency: /^[A-Z]{3}$/.test(String(input.currency||'USD').toUpperCase()) ? String(input.currency||'USD').toUpperCase() : 'USD',
      priority: ['standard','express','critical'].includes(input.priority) ? input.priority : 'standard',
      packages: input.packages===undefined||input.packages==='' ? null : num(input.packages,'packages'),
      weightKg: input.weightKg===undefined||input.weightKg==='' ? null : num(input.weightKg,'weightKg'),
      expectedDeliveryAt: input.expectedDeliveryAt ? iso(input.expectedDeliveryAt,'expectedDeliveryAt') : null,
      reference: input.reference ? String(input.reference).trim() : null,
      notes: input.notes ? String(input.notes).trim() : null,
      amount: num(input.amount, 'amount'),                 // invoice amount awaiting payment
      freight: input.freight === undefined ? null : num(input.freight, 'freight'),
      paymentTermsDays: input.paymentTermsDays === undefined ? 15 : num(input.paymentTermsDays, 'paymentTermsDays'),
      ewayBill,
      status: 'created',
      milestones: [{ status: 'created', at: now.toISOString(), by: 'operator', note: null }],
      pod: null,
      payment: { dueDate: null, paidAt: null, paidAmount: null, reference: null },
      // No-app driver link: unguessable token, trip-limited (14 days default).
      driverToken: randomBytes(18).toString('base64url'),
      driverTokenExpiresAt: new Date(now.getTime() + 14 * DAY).toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    this.items.set(c.id, c);
    return c;
  }

  milestone(idOrToken, status, { by = 'operator', note = null, at = new Date() } = {}, viaToken = false) {
    const c = viaToken ? this.byDriverToken(idOrToken) : this.get(idOrToken);
    if (!MILESTONES.includes(status)) throw new ValidationError(`unknown milestone: ${status}`);
    if (MILESTONES.indexOf(status) < MILESTONES.indexOf(c.status))
      throw new ValidationError(`cannot move backwards from ${c.status} to ${status}`);
    if (status !== c.status) {
      c.status = status;
      c.milestones.push({ status, at: new Date(at).toISOString(), by, note });
      c.updatedAt = new Date(at).toISOString();
    }
    return c;
  }

  // POD upload *record*: in concierge pilot the photo arrives on WhatsApp;
  // operator/driver records receiver + photo reference. No binary stored.
  recordPod(idOrToken, input = {}, viaToken = false) {
    const c = viaToken ? this.byDriverToken(idOrToken) : this.get(idOrToken);
    if (c.pod) throw new ValidationError(`POD already recorded for LR ${c.lrNumber}`);
    const receivedAt = input.receivedAt ? iso(input.receivedAt, 'pod.receivedAt') : new Date().toISOString();
    c.pod = {
      receiverName: req(input.receiverName, 'pod.receiverName'),
      receivedAt,
      photoRef: input.photoRef ? String(input.photoRef).trim() : null, // filename / WhatsApp media ref
      condition: input.condition || 'good',                            // good | damaged | shortage
      remarks: input.remarks || null,
      recordedBy: viaToken ? 'driver-link' : 'operator',
    };
    if (c.status !== 'delivered') this.milestone(c.id, 'delivered', { by: c.pod.recordedBy, at: receivedAt });
    // THE wedge: payment clock starts at POD, not at invoice/dispatch.
    c.payment.dueDate = new Date(new Date(receivedAt).getTime() + c.paymentTermsDays * DAY).toISOString();
    c.updatedAt = new Date().toISOString();
    return c;
  }

  markPaid(id, input = {}) {
    const c = this.get(id);
    if (!c.pod) throw new ValidationError('cannot mark paid before POD is recorded');
    if (c.payment.paidAt) throw new ValidationError(`LR ${c.lrNumber} already marked paid`);
    c.payment.paidAt = input.paidAt ? iso(input.paidAt, 'payment.paidAt') : new Date().toISOString();
    c.payment.paidAmount = input.paidAmount === undefined ? c.amount : num(input.paidAmount, 'payment.paidAmount');
    c.payment.reference = input.reference || null;
    c.updatedAt = new Date().toISOString();
    return c;
  }

  summary(now = new Date()) {
    const all = this.list();
    const s = { total: all.length, awaitingPod: 0, dueSoon: 0, overdue: 0, paid: 0,
      inTransit: all.filter(c=>['dispatched','in_transit','out_for_delivery'].includes(c.status)).length,
      delivered: all.filter(c=>c.status==='delivered').length,
      collectedAmount: all.reduce((a,c)=>a+(c.payment?.paidAt?(c.payment.paidAmount??c.amount):0),0),
      invoicedAmount: all.reduce((a,c)=>a+c.amount,0),
      outstandingAmount: 0, overdueAmount: 0, aging: { '1-7d': 0, '8-30d': 0, '30d+': 0 },
      ewayAlerts: [] };
    for (const c of all) {
      const p = paymentState(c, now);
      if (p.state === 'awaiting_pod') s.awaitingPod++;
      if (p.state === 'due_soon') s.dueSoon++;
      if (p.state === 'paid') s.paid++;
      if (p.state === 'overdue') {
        s.overdue++; s.overdueAmount += c.amount;
        s.aging[p.daysOverdue <= 7 ? '1-7d' : p.daysOverdue <= 30 ? '8-30d' : '30d+'] += c.amount;
      }
      if (p.state !== 'paid' && c.pod) s.outstandingAmount += c.amount;
      const a = ewayAlert(c, now);
      if (a && a.level !== 'ok') s.ewayAlerts.push(a);
    }
    return s;
  }

  analytics(now = new Date()) {
    const all=this.list(), byStatus={}, byRoute={}, byCustomer={}, byMonth={};
    for(const m of MILESTONES) byStatus[m]=0;
    let collected=0, invoiced=0, podToPayDays=[], transitDays=[];
    for(const c of all){
      byStatus[c.status]=(byStatus[c.status]||0)+1; invoiced+=c.amount;
      const route=`${c.origin} → ${c.destination}`; byRoute[route]=(byRoute[route]||0)+1;
      byCustomer[c.buyer]=(byCustomer[c.buyer]||0)+c.amount;
      const mo=c.createdAt.slice(0,7); byMonth[mo]=(byMonth[mo]||0)+1;
      if(c.payment?.paidAt){ collected+=c.payment.paidAmount??c.amount;
        if(c.pod) podToPayDays.push((new Date(c.payment.paidAt)-new Date(c.pod.receivedAt))/DAY); }
      if(c.pod) transitDays.push((new Date(c.pod.receivedAt)-new Date(c.createdAt))/DAY);
    }
    const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length*10)/10:null;
    const top=o=>Object.entries(o).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value).slice(0,8);
    return { summary:this.summary(now), byStatus, topRoutes:top(byRoute), topCustomers:top(byCustomer),
      byMonth:Object.entries(byMonth).sort().map(([month,count])=>({month,count})),
      invoiced, collected, collectionRate: invoiced?Math.round(collected/invoiced*1000)/10:0,
      avgDaysPodToPayment:avg(podToPayDays), avgDaysToPod:avg(transitDays) };
  }
  customers(now = new Date()) {
    const map=new Map();
    for(const c of this.list()){
      if(!map.has(c.buyer)) map.set(c.buyer,{name:c.buyer,phone:c.buyerPhone||null,consignments:0,invoiced:0,outstanding:0,overdue:0,paid:0,lastAt:c.createdAt});
      const r=map.get(c.buyer); r.consignments++; r.invoiced+=c.amount; if(c.buyerPhone) r.phone=c.buyerPhone;
      if(c.createdAt>r.lastAt) r.lastAt=c.createdAt;
      const ps=paymentState(c,now);
      if(ps.state==='paid') r.paid+=c.payment.paidAmount??c.amount;
      else if(c.pod) r.outstanding+=c.amount;
      if(ps.state==='overdue') r.overdue+=c.amount;
    }
    return [...map.values()].sort((a,b)=>b.outstanding-a.outstanding||b.invoiced-a.invoiced);
  }
  toJSON() { return this.list(); }
  static fromJSON(rows = []) { const s = new Store(); for (const r of rows) s.items.set(r.id, r); return s; }
}

export function publicView(c, now = new Date()) {
  const { driverToken, ...rest } = c; // never leak driver token in list views
  return { ...rest, paymentState: paymentState(c, now), ewayAlert: ewayAlert(c, now) };
}
export function driverView(c) {
  // What the no-app link shows: this trip only, no amounts/other customers.
  return { lrNumber: c.lrNumber, origin: c.origin, destination: c.destination,
    vehicleNumber: c.vehicleNumber, driverName: c.driverName, status: c.status,
    milestones: c.milestones, podRecorded: Boolean(c.pod), nextMilestones: MILESTONES };
}

export function filterConsignments(rows, { q='', status='', payment='', sort='newest' } = {}, now=new Date()) {
  let out=[...rows];
  if(q){ const needle=String(q).toLowerCase();
    out=out.filter(c=>[c.lrNumber,c.invoiceNumber,c.shipper,c.buyer,c.origin,c.destination,c.vehicleNumber,c.driverName,c.goods,c.reference]
      .filter(Boolean).join(' ').toLowerCase().includes(needle)); }
  if(status) out=out.filter(c=>c.status===status);
  if(payment) out=out.filter(c=>paymentState(c,now).state===payment);
  const by={ newest:(a,b)=>b.createdAt.localeCompare(a.createdAt), oldest:(a,b)=>a.createdAt.localeCompare(b.createdAt),
    amount_desc:(a,b)=>b.amount-a.amount, amount_asc:(a,b)=>a.amount-b.amount,
    due:(a,b)=>(a.payment?.dueDate||'9999').localeCompare(b.payment?.dueDate||'9999') };
  return out.sort(by[sort]||by.newest);
}
const csvCell=v=>`"${String(v??'').replace(/"/g,'""')}"`;
export function toCsv(rows, now=new Date()) {
  const head=['LR','Invoice','Shipper','Customer','Origin','Destination','Vehicle','Driver','Status','Goods','Currency','Amount','POD receiver','POD at','Payment due','Payment state','Paid at','Payment reference','Document expiry'];
  const lines=rows.map(c=>[c.lrNumber,c.invoiceNumber,c.shipper,c.buyer,c.origin,c.destination,c.vehicleNumber,c.driverName,c.status,c.goods,c.currency||'USD',c.amount,c.pod?.receiverName,c.pod?.receivedAt,c.payment?.dueDate,paymentState(c,now).state,c.payment?.paidAt,c.payment?.reference,c.ewayBill?.expiresAt].map(csvCell).join(','));
  return [head.map(csvCell).join(','),...lines].join('\n')+'\n';
}
