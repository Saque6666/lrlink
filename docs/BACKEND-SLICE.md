# Minimal Backend Slice (v4.2 — done) + Next
Backend is commodity; do not gold-plate before pilots pay.

## Done in LRLink v4.2.0
- Verified receivable engine: `verifiedReceivable()` score/grade/route/blockers/evidence (`src/core.mjs`).
- APIs: `GET /api/receivables`, `GET /api/consignments/:id/receivable`,
  `POST /api/consignments/:id/document-check|buyer-accept|dispute`.
- Tenant field (`tenantId`, default `pilot`) on every consignment.
- Audit trail per consignment (created/document_check/buyer_accepted/dispute events).
- Backup/export: `GET /api/backup` (full JSON), CSV now includes verified score/route.
- Operator token: set `LRLINK_TOKEN` env in Vercel → API requires `x-lrlink-token`. **Do this before real customer data.**
- Tests: 28/28 (`test/receivable.test.mjs` covers route ladder, dispute, overdue escalation, HTTP).

## Known limits (honest, in-product)
- Vercel `/tmp` storage is ephemeral — data can reset on redeploy/cold start. Demo/pilot-concierge only until real DB.
- No real accounts/auth, no push notifications, POD photo is a reference not binary upload, ExportDoc score is recorded manually (no OCR/API sync yet).

## Next slice ONLY when ≥10 paying (Days 46–75 gate)
1. Postgres (Supabase/Neon) + row-level tenant isolation; migrate Store interface.
2. Real auth (magic link), roles (operator/viewer), session audit.
3. Object storage for POD photos; ExportDoc API sync of document-check score.
4. Scheduled backups + restore test; DPDP/privacy data-deletion endpoint.
Estimated: 1–2 weeks. Not before paid proof.
