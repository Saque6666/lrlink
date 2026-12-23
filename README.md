# LRLink — Concierge MVP (POD-to-Payment Wedge)

Zero-dependency Node prototype for the LRLink concierge pilot.
Source decisions: `../LOGISTICS-PRODUCTS.md` (Product 1) and
`../../VALIDATION-REPORT.md` §6 (CONDITIONAL GO — concierge pilot only,
≤20% of Ace's time, gates Day 14/30/60/90).

## The wedge — read this before selling

**LRLink is NOT a tracking-link product.** A direct clone already exists:
**LR Manager does WhatsApp driver-link tracking + POD photo + AI POD reading
at ₹9/shipment (free starter)** — that kills any ₹15–40/shipment pricing for
tracking alone (VALIDATION-REPORT §6).

LRLink's wedge is shipper-side:

1. **POD-to-payment** — the payment clock starts when POD is recorded;
   dashboard shows due-soon / overdue / aging (1–7d, 8–30d, 30d+) so the
   shipper chases money, not phone calls. *This is the product.*
2. **E-way-bill expiry alerts** — warning ≤24h, critical ≤6h, expired.
3. **Tamil in-person service** — Ace onboards dispatchers face-to-face in
   Ambur–Vellore–Chennai; templates in Tamil + English.
4. Driver no-app link = **milestones only. Never promise live GPS.**

Pricing anchor to test (hypothesis, not market data): do not price above
the ₹9/shipment competitor anchor for tracking; charge for the
POD-to-payment outcome/service (e.g. per-consignment concierge fee or a
small monthly dispatch-desk fee) and let real-money pilots decide.
Praise scores zero — only paid consignments count. Gate: ≥3 paying
customers / ≥500 consignments by Day 90, else park the division.

## Run

```bash
cd ~/workspace/empire/logistics/lrlink
npm test          # 6 tests, node:test, zero deps
npm start         # http://127.0.0.1:8787  (binds localhost by default)
```

Optional: `LRLINK_TOKEN=<secret> npm start` requires header
`x-lrlink-token` on operator APIs. `PORT=`, `HOST=`, `LRLINK_DATA=`
override port/bind/data file. Data persists to `data/consignments.json`
(git-ignored; delete to reset). Click **Seed demo data** for a demo LR +
an overdue POD example.

## Concierge pilot instructions (operator = Ace)

1. **Recruit:** interview 15 dispatchers/transporters first
   (VALIDATION-REPORT §8D). Pilot only firms that commit real consignments.
2. **Onboard in person (Tamil):** sit at the dispatch desk. For each
   consignment, create it in the dashboard (LR, invoice, shipper, buyer +
   WhatsApp, transporter, driver + WhatsApp, vehicle, route, amount,
   payment terms in days from POD, e-way number + expiry or distance).
3. **Driver:** send the generated `/d/<token>` link on WhatsApp using the
   Tamil driver template (dashboard → *WhatsApp msgs*). Driver taps
   milestones; no app, no GPS. Link is trip-limited (14 days) and shows
   only that trip — no amounts, no other customers.
4. **Buyer:** send dispatched / POD-request templates manually from the
   business number, only to parties to the consignment who expect updates.
   LRLink never auto-sends WhatsApp messages in this pilot.
5. **POD:** photo arrives on WhatsApp (concierge reality). Record receiver
   name + photo reference in the dashboard (or driver submits via link).
   This starts the payment due-date clock automatically.
6. **Chase payment:** daily, check dashboard overdue/due-soon + aging;
   send the Tamil/English payment-reminder template with POD date + due
   date. Mark paid with the UTR/reference when money lands.
7. **E-way:** check alerts daily; warn driver/transporter at ≤24h/≤6h.
   Expiry estimated from distance uses 1 day/200 km — **always verify on
   the official e-way bill portal**; LRLink is an alert, not compliance.
8. **Measure weekly:** calls/consignment before vs after, POD turnaround,
   driver link tap rate, days POD→payment, paid consignments. Review with
   the customer; charge from pilot #2 onward — free pilots lie.
9. **Privacy:** named customers only, driver/buyer opt-in, trip-limited
   link, no location tracking, delete `data/consignments.json` rows on
   request. Do not expose the dashboard publicly without `LRLINK_TOKEN`
   + HTTPS reverse proxy.

## API

| Route | Purpose |
|---|---|
| `GET /` | Operator dashboard UI |
| `GET /d/:token` | Driver no-app milestone + POD page (Tamil/English) |
| `POST /api/consignments` | Create consignment/LR → returns `driverLink` |
| `GET /api/consignments` | List + summary (awaiting POD, overdue, aging, e-way alerts) |
| `GET /api/consignments/:id` | One consignment + driver link |
| `POST /api/consignments/:id/milestone` | `{status}` dispatched/in_transit/out_for_delivery/delivered |
| `POST /api/consignments/:id/pod` | `{receiverName, receivedAt?, photoRef?, condition?, remarks?}` → sets payment due date |
| `POST /api/consignments/:id/paid` | `{paidAmount?, reference?, paidAt?}` |
| `GET /api/consignments/:id/messages` | All WhatsApp templates (ta/en) + wa.me links |
| `GET /api/alerts` | E-way alerts + due-soon/overdue payments |
| `GET /api/driver/:token` · `POST .../milestone` · `POST .../pod` | Driver-link API |
| `POST /api/demo/seed` | Demo data |

Example:

```bash
curl -s localhost:8787/api/consignments -H 'content-type: application/json' -d '{
  "lrNumber":"LR-1001","invoiceNumber":"INV-42","shipper":"Ambur Leather Co",
  "buyer":"Chennai Buyer","buyerPhone":"9876543210","driverName":"Murugan",
  "driverPhone":"9876543211","vehicleNumber":"TN23 AB 1234","origin":"Ambur",
  "destination":"Chennai","goods":"Shoe uppers","amount":185000,
  "paymentTermsDays":15,"ewayBill":{"number":"EWB123","distanceKm":180}}'
```

## Files

```
src/core.mjs       Store, milestones, POD→payment, e-way alerts (pure logic)
src/templates.mjs  WhatsApp templates Tamil/English + wa.me links
src/server.mjs     Zero-dep HTTP server + API (localhost default)
public/index.html  Dashboard UI
public/driver.html Driver no-app page
test/core.test.mjs 6 tests: LR, driver link, POD→payment, e-way, templates, HTTP e2e
data/              consignments.json (runtime, git-ignored)
```

## Deliberately NOT built (concierge scope)

Live GPS, freight matching, payments/credit, OCR/AI POD reading (that's
the ₹9 competitor's game), ULIP integration, auto-WhatsApp sending,
multi-user auth. Build only what ≥3 paying firms prove they need.

## Vercel
Import this repo, no build command; `src/server.mjs` default-exports the server, `vercel.json` is `{}`. On Vercel data defaults to `/tmp/lrlink-consignments.json` (ephemeral per instance — demo/pilot only, resets on redeploy). Set `LRLINK_TOKEN` env to protect operator API in production.
