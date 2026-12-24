# Verified Receivable — 90-Day Plan
**Founder:** Mohammed Saque N · **Product:** LRLink (https://lrlink.vercel.app/receivables) + ExportDoc Copilot (https://exportdoc-copilot.vercel.app)
**Wedge:** Proof an invoice is real, delivered (POD), document-consistent and undisputed → paid faster / finance-ready. LRLink does not lend or guarantee payment.

## Decision (frozen)
- ONE wedge, ONE cluster, paid pilots. No 4th app. No generic marketing for 3 apps.
- RakshaVaani = frozen free trust/SEO funnel (see RAKSHAVAANI-FREEZE.md). No new features except security/bug fixes.
- ExportDoc = document-consistency engine feeding LRLink score, not a separate sales push.
- Backend = minimal slice only (see BACKEND-SLICE.md) until pilots pay.

## Days 1–14 — Pick beachhead by access
- [ ] List 30 reachable transporters/exporters in one cluster (physical access wins). Pick the side with 30 reachable in 2 weeks.
- [ ] Instrument: baseline DSO (days POD→payment), % invoices with POD photo, % document mismatches, dispute rate.
- [ ] Minimal backend slice live: token, tenantId, audit trail, backup export (done v4.2); set LRLINK_TOKEN in Vercel before real customer data.
- [ ] Pilot kit ready (PAID-PILOT-KIT.md). Charge from day 1.

## Days 15–45 — Concierge paid pilots
- [ ] 100 conversations, 20 concierge pilots started, every pilot paid (even token amount).
- [ ] Weekly ops-staff usage check: are they opening /receivables without being chased?
- [ ] Record every blocker: POD missing / docs mismatch / no buyer acceptance / dispute — that distribution IS the product roadmap.

## Days 46–75 — Prove money movement
- [ ] 10 paying customers. Measured DSO drop or refund/mismatch rescued, in numbers.
- [ ] 3 testimonials (named, with metric). 1 finance/lender partner shown a verified evidence-pack sample.
- [ ] Pricing test: SaaS per seat vs per-verified-receivable vs % success fee. Keep the one they pay without flinching.

## Days 76–90 — Kill / continue gates
Continue only if ALL: ≥10 paying · ≥30% pilot→paid · ops staff weekly active unprompted · CAC < 2 months revenue.
- Fail → switch beachhead ONCE (transporters ↔ exporters). Do not build a 4th app.
- Pass → raise/partner for sales capacity before more engineering.

## Billion stack (later, in order)
SaaS/usage → per-verification API → routing take (0.1–0.5% via partner, never own balance sheet first) → buyer payment-behaviour score licensing → insurance/FX distribution. Never build on a toll a government can abolish; build on risk reduction buyers pay for voluntarily.
