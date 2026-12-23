# LRLink device & install verification — v4.1.0

Last verified: 2026-12-24, against a local server seeded with the six
sample consignments, driven by headless Chromium (Playwright-core).
Every route was loaded at every width below: `/`, `/dashboard`,
`/consignments`, `/consignments/new`, `/consignments/:id`, `/tracking`,
`/pod`, `/payments`, `/customers`, `/reports`, `/driver`,
`/driver/:token`, `/settings`, `/profile`, `/notifications`, `/help`,
`/about`, `/contact`, `/privacy`, `/terms`, `/offline` (21 pages).
Checks per page: horizontal overflow (`scrollWidth` vs viewport and
per-element right edge), JS page errors, sidebar/bottom-nav state,
table mode, dashboard KPI columns, header height, small tap targets
in chrome/toolbars/row actions, bottom-nav sideways scroll.
Screenshots were taken and eyeballed at 390/768/820/1280/1440.

## Width results (after v4.1 fixes)

| Width | Class | Nav | Header | KPI cols | Tables | Overflow | Result |
|---|---|---|---|---|---|---|---|
| 360px | phone | bottom nav (8 items, no scroll) | 61px, one row | 2 | card mode | none, 21/21 pages | ✅ |
| 390px | phone | bottom nav (8 items, no scroll) | 61px, one row | 2 | card mode | none, 21/21 pages | ✅ |
| 768px | tablet | bottom nav | 70px, one row (search fits) | 4 | real table, compact | none, 21/21 pages | ✅ |
| 820px | tablet | bottom nav | 70px, one row | 4 | real table, compact | none, 21/21 pages | ✅ |
| 1280px | desktop | sidebar | 70px + search/bell/profile | 5 | real table | none, 21/21 pages | ✅ |
| 1440px | desktop | sidebar | 70px + search/bell/profile | 6 | real table | none, 21/21 pages | ✅ |

Breakpoints: ≤700px phone (one-row header, card tables, 2-col KPIs,
16px inputs so iOS doesn't zoom on focus), 701–900px tablet (bottom
nav, real compact tables, flexible search), ≥901px sidebar layout.
Driver trip page (`/driver/:token`) verified at phone widths:
milestone buttons are full-width ≥56px, no operator chrome, no
install popup, no overflow.

## Bugs found by the audit and fixed in v4.1

1. Phone header wrapped to **3 rows / 172px**: a later
   `.top-search{display:flex}` rule silently overrode the mobile
   `display:none`. Search + breadcrumbs now yield on ≤700px
   (search lives on Consignments; the page heading names the module).
2. Tablet header wrapped the avatar to a second row at 820px —
   search is now flexible (`flex:1;min-width:0`, kbd hint hidden
   ≤1100px).
3. Bottom nav scrolled sideways, hiding Payments/Alerts/More —
   all 8 items now share the width (`flex:1 1 0;min-width:0`).
4. Tables stayed in card mode on tablets, wasting the width —
   real compact tables at 701–900px, card mode is phone-only.
5. Toast covered the bottom nav on mobile — offset above it
   (install popup too), respecting `safe-area-inset-bottom`.
6. "A new LRLink version is ready" toast fired on **first** install
   (`updatefound` fires then too) — now only when replacing an
   existing service worker.
7. Tap targets: row actions 36px → 44px, footer links → 40px rows,
   brand link → 44px. Link/badge contrast raised to ≥4.5:1
   (`#0369a1`/`#075985`, dark-mode equivalents).
8. Header menus left `aria-expanded="true"` after outside-click;
   Escape now closes menus/search and returns focus to the button.
9. `prefers-reduced-motion` now also stops animations (skeleton,
   install popup), not just transitions.

## Install flow per platform

Decision logic is pure and unit-tested in `public/js/install-core.js`
(`test/install.test.mjs`); UI lives in `public/js/shared.js`.

**Engagement gate (all platforms):** the popup only appears after
real use — a second page view, a successful write (first consignment,
POD, payment, sample data), or 25s on the page — and never sooner
than 4s after load, never over the onboarding dialog, never on
`/settings` (it has the install card) and never on a driver link.
Dismissing ("Not now", ×, Escape, or dismissing the native prompt)
starts a **14-day cooldown**; after 3 dismissals, **60 days**.
State is in `localStorage` (`lrlink-install-*`).

| Platform | Behaviour |
|---|---|
| Android Chrome / Edge / Samsung Internet | `beforeinstallprompt` is captured (`preventDefault`), custom popup at the engaged moment; **Install app** calls the captured `prompt()`, `userChoice` accepted → installed flag + toast, dismissed → cooldown. `appinstalled` hides popup + header button. |
| Desktop Chrome / Edge | Same as Android; header **Install app** button also appears once the prompt is capturable. |
| iPhone/iPad Safari | No install API exists, so the popup shows the steps: **Share → Add to Home Screen → Add**. Header button opens the same instructions. |
| iPhone/iPad other browsers (Chrome/Firefox shells) | Popup explains install needs Safari: open the site in Safari → Share → Add to Home Screen. |
| Firefox desktop / no install API | No auto popup (nothing to trigger); Settings → Install explains the manual route. |
| Already installed / standalone | Popup and header button never show (`display-mode: standalone` or iOS `navigator.standalone`). |

Manifest: `display: standalone`, `start_url: /dashboard`,
`scope: /`, theme/background `#0b1f3a`, icons 192/512 (`any`) +
512 `maskable` (real PNG dimensions asserted in tests), shortcuts
(New/Tracking/Payments/Reports/Alerts), narrow + wide screenshots
for the richer install UI. Service worker (`lrlink-shell-v4.1.0`)
precaches every page shell + `install-core.js`/`shared.js`; `/api/*`
is network-only with an explicit offline 503, so data is never
served stale and writes are never faked — offline mutations queue
in `localStorage` (`lrlink-offline-queue-v2`, unchanged) and replay
on reconnect. Verified headless: offline navigation to `/payments`
serves the shell, offline `/api/consignments` returns 503.

**Simulated, not real-device:** headless Chromium never fires
`beforeinstallprompt`, so the audit dispatched a synthetic event
with stub `prompt()`/`userChoice` and verified: popup hidden before
the event, shown after engagement + delay with focus moved to it,
Install click calls `prompt()` and records installation, dismissal
cooldown suppresses it, and an iOS Safari user-agent gets the
instructions variant. Real Android/iOS hardware was not available;
the native prompt itself and iOS home-screen behaviour remain
unverified on physical devices.

## Honest limits (unchanged)

- Server storage on the hosted deployment is ephemeral `/tmp` —
  demo/pilot only, data can reset when the instance recycles.
  The install popup and offline queue do not change that; queued
  writes live on-device until they sync.
- No account sign-in (local profile only), driver links show
  milestones only, never live GPS.
