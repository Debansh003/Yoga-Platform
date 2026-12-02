# ZenFlow Certificate Generation Architecture & Runbook

## Overview

ZenFlow issues milestone-based **Certificates of Completion** strictly after class sessions are **completed** (`ClassSession.status = 'COMPLETED'`) with `ATTENDED` or `LATE` attendance, generates deterministic print-ready A4 landscape PDFs **on demand in memory** for direct browser download (without storing PDFs on the server or in Supabase Storage buckets), and provides instant public verification via QR codes at `/verify/:code`.

---

## Core Flow

1. **Evaluation & Idempotent Issuance (`certificatesService.evaluateMilestones`)**
   - Called inside the transaction when an instructor completes a live session (`completeInstructorSession`), overrides attendance (`overrideInstructorSessionAttendance`), or accepts a dispute (`respondToInstructorDispute`).
   - Only counts attendance rows belonging to sessions with `status = 'COMPLETED'` and valid bookings (`BOOKED` or `COMPLETED`).
   - Acquires a per-user PostgreSQL transaction advisory lock (`pg_advisory_xact_lock`).
   - Inserts `Certificate` via `INSERT ... ON CONFLICT ("userId", "milestoneId") DO NOTHING` with an unguessable `ZF-XXXXXXXXXX` code (base-31 without `0, O, 1, I, L`), `renderStatus = 'READY'`, snapshot `holderName` (control chars stripped), `title`, `description`, `metrics`, `templateId`, and `templateVersion`.
   - Appends `CertificateEvent` (`ISSUED`) and enqueues `OutboxJob` (`type: 'certificate.render'`) to record the deterministic SHA-256 fingerprint and notify the student in-app.
2. **Stateless On-Demand PDF Download (`GET /api/me/certificates/:id/download`)**
   - Verifies student ownership and checks `status !== 'REVOKED'`.
   - Builds the deterministic A4 landscape (`842 × 595 pt`) PDF completely in memory using `pdf-lib`, `@pdf-lib/fontkit`, `regenerator-runtime`, vector botanical lotus/crest/calligraphic artwork, `qrcode`, and bundled SIL OFL fonts (`PlayfairDisplay`, `Figtree`, `NotoSansDevanagari`, `NotoSansGurmukhi`).
   - Streams `Content-Type: application/pdf` (`Content-Disposition: attachment; filename="zenflow-certificate-<CODE>.pdf"`, `Cache-Control: no-store`) directly to the browser. **Nothing is written to disk or Supabase Storage buckets.**
3. **Public Verification (`GET /api/certificates/verify/:code`)**
   - Rate-limited public lookup at `/verify/:code` returning non-PII credential details, live `ISSUED`/`REVOKED` status, and `pdfSha256` fingerprint.

---

## Required Environment Variables

| Variable | Server / Client | Purpose |
| --- | --- | --- |
| `PUBLIC_APP_URL` | Server | Canonical frontend URL encoded into PDF QR codes (falls back to `CLIENT_URL` in dev). |
| `CERTIFICATE_MAX_RENDER_ATTEMPTS` | Server | Background notification/checksum worker retry limit (default `5`). |

---

## Operations & Commands

- Apply schema migration: `npx prisma migrate deploy --schema prisma/schema.prisma`
- Seed default template & 6 baseline milestones (starting with `1-Class First Step`): `npx prisma db seed`
- Start background notification/checksum worker locally: `npm run worker`
- Regenerate visual PDF samples (`docs/certificate-samples/*.pdf`): `node server/scripts/generate-sample-certificates.js`
- Admin Backfill: Open **Admin Console → Certificates & Templates → Milestones & Backfill** (`dryRun: true` previews eligible users first before confirming issuance).
