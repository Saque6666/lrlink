# LRLink v2 — Consignment, Proof of Delivery & Payment (Installable PWA)

**Live:** https://lrlink.vercel.app · Zero-dependency Node, no build step.

LRLink is for freight operators, shippers and dispatch desks anywhere:
create a consignment, send the driver a no-app milestone link, capture
proof of delivery (POD), and get paid on time. **The wedge is
POD-to-payment** — the payment clock starts when POD is recorded, and
the dashboard shows due-soon / overdue / receivables aging so you chase
money, not phone calls. Tracking links alone are a commodity (large
TMS/visibility platforms — Locus, FarEye, LogiNext, Fleetx, project44 —
bundle tracking, driver apps, POD and analytics); LRLink stays focused
on the shipper-side cash outcome, usable in minutes with no onboarding.

Driver link = **milestones only. Never live GPS.**

## Install as an app (PWA)

Open the live URL, then:

- **Android / Chrome / Edge:** tap **Install app** in LRLink, or browser
  menu → *Install app / Add to Home screen*.
- **iPhone / iPad (Safari):** **Share → Add to Home Screen → Add.**
- **Desktop:** install icon in the address bar.

Installed LRLink runs full-screen, loads offline (service-worker app
shell), and **queues any updates entered offline on-device** — they sync
automatically on reconnect and are listed in Settings until synced.
Consignment data is never cached by the service worker and a write is
never silently dropped or faked.

## What's inside (v2)

- **Dashboard** — KPI cards (in transit, awaiting POD, due soon,
  overdue, outstanding, collected), status pipeline, alerts, recent.
- **Consignments** — search, status/payment filters, sorting, CSV
  export, detail view, milestone/POD/paid actions, message templates.
- **Create** — full consignment form (currency, priority, packages,
  weight, expected delivery, transport-document expiry) → driver link.
- **Tracking** — live milestone pipeline from driver links.
- **Proof of delivery** — everything awaiting POD; recording POD starts
  the payment clock.
- **Payments / Receivables** — open receivables + aging (1–7d, 8–30d,
  30d+), print statement, share summary.
- **Customers** — invoiced / outstanding / overdue / paid per customer.
- **Reports / Analytics** — collection rate, avg days POD→payment and
  to POD, pipeline, top routes/customers, monthly volume.
- **Settings / Help** — install instructions (incl. iOS), preferences,
  offline-queue inspector, how-it-works.
- Sample data (6 international consignments), empty/error states,
  mobile bottom navigation, dark-mode aware, print styles.

## Run

```bash
npm test    # node:test, zero deps
npm start   # http://127.0.0.1:8787
```

Optional: `LRLINK_TOKEN=<secret> npm start` requires header
`x-lrlink-token` on operator APIs. `PORT=`, `HOST=`, `LRLINK_DATA=`
override port/bind/data file. Data persists to `data/consignments.json`
(git-ignored; delete to reset). On Vercel data defaults to `/tmp`
(ephemeral per instance — demo/pilot only).

## API

| Route | Purpose |
|---|---|
| `GET /` | PWA app shell |
| `GET /manifest.webmanifest` · `/sw.js` · `/offline.html` · `/icons/*` | PWA assets |
| `GET /d/:token` | Driver no-app milestone + POD page |
| `GET /api/health` | `{ ok, service, version, pwa }` |
| `POST /api/consignments` | Create → returns `driverLink` |
| `GET /api/consignments?q=&status=&payment=&sort=` | List + summary, searchable |
| `GET /api/consignments/:id` | One consignment + driver link |
| `POST /api/consignments/:id/milestone` | `{status}` forward-only |
| `POST /api/consignments/:id/pod` | `{receiverName, …}` → sets payment due date |
| `POST /api/consignments/:id/paid` | `{paidAmount?, reference?, paidAt?}` |
| `GET /api/consignments/:id/messages` | Message templates + wa.me links |
| `GET /api/analytics` · `/api/customers` | Reports data |
| `GET /api/export.csv` | CSV export (same filters as list) |
| `GET /api/alerts` | Document-expiry + due-soon/overdue payments |
| `GET/POST /api/driver/:token[/milestone\|/pod]` | Driver-link API |
| `POST /api/demo/seed` | 6 sample consignments |

```bash
curl -s localhost:8787/api/consignments -H 'content-type: application/json' -d '{
  "lrNumber":"LR-1001","invoiceNumber":"INV-42","shipper":"Northgate Manufacturing",
  "buyer":"Harbor Retail Group","buyerPhone":"+14155550142","driverName":"Alex Morgan",
  "driverPhone":"+14155550143","vehicleNumber":"TRK-4821","origin":"Rotterdam",
  "destination":"Hamburg","goods":"Machine parts","amount":18400,"currency":"EUR",
  "paymentTermsDays":15,"ewayBill":{"number":"DOC-8841","distanceKm":460}}'
```

## Operating rules

- Messages are copy/send-manually from your own number, only to
  opted-in parties to the consignment. LRLink never auto-sends.
- Driver links are unguessable, trip-limited (14 days), and show only
  that trip — no amounts, no other customers.
- Transport-document expiry is an alert (warning ≤24h, critical ≤6h),
  estimated at 1 day/200 km when only distance is given — always verify
  on the official portal for your jurisdiction.
- Do not expose the operator dashboard publicly without `LRLINK_TOKEN`
  + HTTPS.

## Files

```
src/core.mjs        Store, milestones, POD→payment, alerts, analytics, CSV
src/templates.mjs   Message templates + wa.me links
src/server.mjs      Zero-dep HTTP server, API + static PWA assets
public/index.html   App shell (9 views)      public/app.js    SPA + offline queue
public/styles.css   Responsive UI            public/driver.html Driver page
public/manifest.webmanifest · sw.js · offline.html · icons/   PWA
test/               core + PWA/API tests
```

## Deliberately not built

Live GPS, route optimisation, freight matching, payments/credit, OCR,
auto-messaging, multi-user auth. Those are the big TMS platforms' game;
LRLink wins on POD-to-payment for operators they don't serve.
