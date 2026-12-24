# Paid Pilot Kit — Verified Receivable
**Live demo:** https://lrlink.vercel.app/receivables (Load sample data → one finance-ready, one fix-documents)
**Document check:** https://exportdoc-copilot.vercel.app/check

## One-line pitch
"We prove your invoice is real, delivered, document-consistent and undisputed — so your buyer pays faster, and a finance partner can price it. You pay only for the pilot; we measure days-to-payment before and after."

## Pilot offer (charge from day 1 — no free pilots)
- Duration: 30 days, one cluster, up to 50 consignments/invoices.
- Price test A: flat pilot fee (anchor: less than one day of delayed payment on one invoice).
- Price test B: per verified receivable. Price test C: % of amount collected early / mismatch rescued.
- Success metric agreed in writing before start: DSO drop, % finance-ready, mismatches caught, disputes resolved.
- Exit: if metric missed, pilot ends — no lock-in, data export (CSV + /api/backup) handed over.

## Onboarding checklist (per pilot customer)
1. Baseline: last 20 invoices — POD date, payment date, disputes, document errors. Compute baseline DSO.
2. Create consignments in LRLink; driver link for milestones + POD.
3. Run ExportDoc check on invoice/packing/BL; record score in /receivables.
4. Buyer acceptance step: send evidence pack, record acceptance.
5. Weekly 15-min review: score distribution, blockers, overdue escalation list.
6. Day-30 report: DSO before/after, finance-ready amount, blockers fixed, testimonial ask.

## Objection handling (honest)
- "Are you a lender?" No. We verify and route; finance partners decide and lend. No payment guarantee.
- "We already chase on WhatsApp." Keep WhatsApp — LRLink gives the evidence pack + score so the chase ends.
- "Our documents are fine." Then the check scores 100 and buyer acceptance is the only gate — pilot proves it in a week.
- "Data safety?" Pilot workspace, token-protected API, export anytime, delete on request. (Set LRLINK_TOKEN before real data; Vercel /tmp storage is ephemeral — see BACKEND-SLICE.md.)

## Outreach script (short)
"Hi, I built LRLink — it scores whether an invoice is actually ready to be paid: POD + document consistency + buyer acceptance. Transporters/exporters lose weeks because one of those is missing and nobody sees it. I'm running a 30-day paid pilot with [cluster] businesses and measuring days-to-payment. 15 minutes to see your score on one real invoice?"

## Tracking sheet columns
Customer · cluster · baseline DSO · pilot start · fee paid · consignments · % finance-ready · top blocker · DSO now · testimonial Y/N · converted Y/N
