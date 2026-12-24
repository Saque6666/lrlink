# LRLink v4.2 — Verified Receivable (Flagship Multi-Page PWA)

**Live:** https://lrlink.vercel.app · Zero-dependency Node, no build step.

LRLink is for freight operators, shippers and dispatch desks anywhere:
create a consignment, send the driver a no-app milestone link, capture
proof of delivery (POD), and get paid on time. **The wedge is the verified receivable** (LRLink + ExportDoc merge):
proof an invoice is real, delivered (POD), document-consistent
(ExportDoc score) and undisputed, with buyer acceptance — scored
0–100 at `/receivables` and routed: awaiting POD → fix documents →
buyer acceptance → finance-ready / collect direct / escalate overdue.
LRLink does not lend or guarantee payment. POD still starts the
payment clock. Multi-currency, generic global routes.

## v4.2: verified receivable
- Score = invoice 15 + POD 30 + document consistency 25 + buyer
  acceptance 20 + undisputed 10; grade A–D, blockers, next action.
- APIs: `/api/receivables`, `/api/consignments/:id/receivable`,
  `document-check`, `buyer-accept`, `dispute`, `/api/backup`.
- Minimal backend slice: tenantId, audit trail, backup export;
  set `LRLINK_TOKEN` before real customer data. Tests 28/28.

Driver link = **milestones only. Never live GPS.**

## v4.1: cross-device verification + install popup

- **Verified at 360/390/768/820/1280/1440px** (21 routes each,
  headless Chromium): no horizontal overflow anywhere. Fixed the
  3-row phone header, sideways-scrolling bottom nav, tablet card-mode
  tables, toast-over-nav, first-install update toast, tap targets
  and link contrast. Full checklist: `docs/DEVICE-VERIFICATION.md`.
- **Install popup** — engagement-gated (2nd view / first write / 25s),
  dismissible with a 14-day cooldown (60 days after 3 dismissals),
  native `beforeinstallprompt` on Chromium, Share → Add to Home
  Screen instructions on iOS Safari, hidden when standalone and on
  driver links. Decision logic is pure + unit-tested
  (`public/js/install-core.js`, `test/install.test.mjs`).
- Manifest gained narrow/wide screenshots; SW cache `v4.1.0`.

## v4.0: complete product polish

Flagship rebuild of the product chrome around the same engine:

- **Brand** — "Night Freight": midnight navy `#0b1f3a` + hi-vis amber
  `#f59e0b`, route-link SVG logo (`public/logo.svg`: origin node → dashed
  route → destination chevron), SVG favicon, regenerated PWA icons
  (192/512/maskable/apple-touch), design tokens, dark/light/system theme.
- **App header** — global search with live results (`/` to focus),
  notifications bell + panel with unread badge, profile/avatar menu,
  breadcrumbs, install, New consignment. Driver trip pages intentionally
  have none of this operator chrome.
- **Footer everywhere** — Product / Workspace / Company / Legal columns,
  © 2026 LRLink · Mohammed Saque N.
- **New pages** — `/about`, `/contact` (honest draft-and-copy + GitHub),
  `/privacy`, `/terms`, `/profile` (local profile, no account sign-in yet,
  labelled), `/notifications` (live overdue/due-soon/document/POD alerts
  with read-state and preferences).
- **Settings, completed** — company profile, currency/payment-terms/
  priority defaults, notification preferences, appearance, install,
  offline queue, storage honesty, CSV + JSON export, danger zone.
- **First-run onboarding** — welcome dialog (create / sample data / skip,
  dismissible, remembered locally, replayable from Profile/Settings).
- **Help & FAQ** — searchable FAQ plus module guide and honest limits.
- Empty/loading (skeleton)/error states, toasts, confirm dialogs,
  SVG icon set (no emoji chrome), mobile bottom nav, a11y (skip link,
  aria labels, focus rings, reduced motion).

## v3.1: "Night Freight" redesign

Same multi-page routes/modules, new visual identity at ExportDoc-grade
polish but distinctly logistics: midnight-navy control-tower sidebar and
hero, hi-vis amber/orange route accents and dashed route lines, soft
shadow cards, accent-bar KPI tiles, navy mobile bottom nav, matching
PWA icons/theme. No green, no single-page views.

## v3: a complete multi-page application

v2 was one page with JS-switched views. v3 is a real multi-page app:
every module is its own clean-URL route, its own view file
(`public/pages/*.html`) and its own script (`public/js/*.js`), composed
server-side into a shared layout (`src/layout.mjs`) — grouped left
sidebar on desktop, top bar with breadcrumbs + global search, mobile
bottom navigation, active states everywhere.

Navigation follows the module pattern of the large logistics platforms
(Locus, FarEye, LogiNext, Fleetx, project44): a control-tower
dashboard, shipment register + shipment detail, tracking/visibility,
electronic proof of delivery, driver tooling, settlement/receivables,
customers, analytics/reports, settings and help as separate modules —
grouped here as **Overview / Operations / Finance / System**. Those
platforms bundle dispatch, route optimisation, GPS/telematics, carrier
networks and predictive ETAs; LRLink deliberately stays focused on the
shipper-side cash outcome they don't serve: POD-to-payment, usable in
minutes with no onboarding.

### Route / module map

| Route | Module | View · Script |
|---|---|---|
| `/` | Landing — product overview, module directory, live stats | `landing.html` · `landing.js` |
| `/dashboard` | Dashboard — KPIs, pipeline, alerts, recent | `dashboard.html` · `dashboard.js` |
| `/consignments` | Consignments — search/filter/sort (URL state), CSV | `consignments.html` · `consignments.js` |
| `/consignments/new` | New consignment — booking form → driver link | `consignment-new.html` · `consignment-new.js` |
| `/consignments/:id` | Consignment detail — stepper, timeline, POD/payment/document, driver link | `consignment-detail.html` · `consignment-detail.js` |
| `/tracking` | Tracking — milestone pipeline + lookup | `tracking.html` · `tracking.js` |
| `/pod` | Proof of delivery — awaiting-POD queue, recent POD | `pod.html` · `pod.js` |
| `/payments` | Payments / Receivables — aging, chase list, print statement, paid history | `payments.html` · `payments.js` |
| `/customers` | Customers — invoiced/outstanding/overdue/paid per customer | `customers.html` · `customers.js` |
| `/reports` | Reports / Analytics — collection rate, POD→payment days, routes, months | `reports.html` · `reports.js` |
| `/driver` | Driver links — how they work, open a link | `driver.html` · `driver.js` |
| `/driver/:token` | Driver trip page — milestones + POD (legacy `/d/:token` still works) | `driver-trip.html` · `driver-trip.js` |
| `/notifications` | Notifications — live alerts, read-state, filters | `notifications.html` · `notifications.js` |
| `/profile` | Profile — local operator profile (no sign-in yet) | `profile.html` · `profile.js` |
| `/settings` | Settings — company, defaults, notifications, appearance, install, queue, storage, export | `settings.html` · `settings.js` |
| `/about` · `/contact` | About / Contact (GitHub + draft-and-copy) | `about.html` · `contact.html` |
| `/privacy` · `/terms` | Privacy policy / Terms of use | `privacy.html` · `terms.html` |
| `/help` | Help & FAQ — searchable FAQ, workflow, module guide, offline, limits | `help.html` · `help.js` |
| `/offline` | Offline fallback page | `offline.html` |

Legacy v2 links keep working: `/#payments` (and every other `#view`)
redirects to its module route, `/index.html` → `/`, `/offline.html` →
`/offline`, `/d/:token` driver links still open, and the offline-queue
localStorage keys are unchanged so queued writes survive the upgrade.

## Install as an app (PWA)

Open the live URL, then:

- **Android / Chrome / Edge:** tap **Install app** in LRLink, or browser
  menu → *Install app / Add to Home screen*. The installed app starts
  on `/dashboard`, with shortcuts to New consignment, Tracking,
  Payments and Reports.
- **iPhone / iPad (Safari):** **Share → Add to Home Screen → Add.**
- **Desktop:** install icon in the address bar.

Installed LRLink runs full-screen. **Every module page is precached**
by the service worker, so each page opens offline; dynamic routes fall
back to generic detail/driver shells. Consignment *data* is never
cached — API calls are network-only (explicit offline 503), and any
update entered offline is **queued on-device and synced automatically**
on reconnect, listed in Settings until synced. A write is never
silently dropped or faked.

## Run

```bash
npm test    # node:test, zero deps — core, API, every page route, PWA
npm start   # http://127.0.0.1:8787
```

Optional: `LRLINK_TOKEN=…` requires header `x-lrlink-token` on
operator APIs. `PORT=`, `HOST=`, `LRLINK_DATA=` override
port/bind/data file. Data persists to `data/consignments.json`
(git-ignored; delete to reset).

> **Storage caveat:** on Vercel data defaults to `/tmp`
> (**ephemeral per instance — demo/pilot only**; it can reset when the
> instance recycles). Export CSV for records you must keep, and point
> `LRLINK_DATA` at durable storage (or a database) before live use.
> This caveat is also stated in Settings → Data & storage.

## API (unchanged from v2, plus health route map)

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok, service, version, pwa, architecture, routes }` |
| `POST /api/consignments` | Create → returns `driverLink` (`/driver/:token`) |
| `GET /api/consignments?q=&status=&payment=&sort=` | List + summary, searchable |
| `GET /api/consignments/:id` | One consignment + driver link |
| `POST /api/consignments/:id/milestone` | `{status}` forward-only |
| `POST /api/consignments/:id/pod` | `{receiverName, …}` → sets payment due date |
| `POST /api/consignments/:id/paid` | `{paidAmount?, reference?, paidAt?}` |
| `GET /api/consignments/:id/messages` | Message templates + wa.me links |
| `GET /api/analytics` · `/api/customers` | Reports / customers data |
| `GET /api/export.csv` | CSV export (same filters as list) |
| `GET /api/alerts` | Document-expiry + due-soon/overdue payments |
| `GET/POST /api/driver/:token[/milestone\|/pod]` | Driver-link API |
| `POST /api/demo/seed` | 6 sample consignments (global routes) |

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
src/layout.mjs      Brand + shell: sidebar, header (search/bell/profile), footer, onboarding
src/server.mjs      Zero-dep HTTP server: page routes + API + static assets
public/pages/*.html One view file per module (landing … offline, not-found)
public/js/shared.js Shared client: API, offline queue, dialogs, table, PWA install
public/js/*.js      One script per module (dashboard.js, payments.js, …)
public/styles.css   Shared responsive UI (sidebar / bottom nav / print)
public/logo.svg · favicon.svg                  Route-link brand mark
public/manifest.webmanifest · sw.js · icons/   PWA (precaches all routes)
public/app.js       Legacy v2 shim: /#view → module route
test/               Core + API + route/PWA tests
```

## Deliberately not built / honest gaps

Live GPS, route optimisation, freight matching, payments/credit, OCR,
auto-messaging, multi-user auth. Those are the big TMS platforms' game;
LRLink wins on POD-to-payment for operators they don't serve.

Known gaps, stated in-product: no production database on this deployment
(ephemeral `/tmp` storage), no account sign-in (local profile only), no
POD photo binary storage (reference only), no support inbox backend
(Contact drafts locally and links to GitHub issues).
