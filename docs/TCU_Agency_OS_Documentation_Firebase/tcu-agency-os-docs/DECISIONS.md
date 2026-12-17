# Product and Technical Decisions

## TCU Agency OS

This document records initial decisions and unresolved questions. Update
it when a decision is confirmed.

## Confirmed baseline

  Topic                  Baseline
  ---------------------- ------------------------------------------------
  Product                Internal agency operations web app
  Organization           The Creative Unit
  Initial brands         10 placeholders, BR01--BR10
  Access                 Internal team only
  Finance scope          Client invoices/payments and internal expenses
  Default currency       INR
  Default timezone       Asia/Kolkata
  Product architecture   Modular monolith
  Initial data store     Cloud Firestore (NoSQL)
  Frontend               Next.js + TypeScript
  Data access            Firebase Client/Admin SDK
  MVP client portal      Out of scope

## Recommended decisions pending confirmation

### 0. Firebase project setup

Recommendation: separate Firebase projects for development, staging and production; use Firestore Native mode, Firebase Authentication, Cloud Storage, Cloud Functions and Emulator Suite. Keep Admin SDK credentials server-only and prefer Application Default Credentials in Google Cloud.

### 1. Authentication

Recommendation: invitation-only Firebase Authentication. Decide whether to enable Google sign-in for the TCU team or email/password invitations.

### 2. File storage

Recommendation: Firebase Cloud Storage with private Storage Rules for invoices, receipts, drafts and final exports; keep very large raw footage in an existing drive and store controlled links. Question: Where does TCU currently store
shared files?

### 3. Invoice and tax requirements

Recommendation: track invoice line items, taxes, payment references, and
invoice PDF. Do not build accounting or GST filing in MVP. Question: Is
automated GST invoice generation required, or is attaching an externally
generated invoice sufficient?

### 4. Deliverable counting

Recommendation: one creative deliverable counts once, even if
cross-posted to multiple platforms, unless a brand contract defines
channel placements separately. Question: Does TCU sell deliverables by
creative asset or by platform placement?

### 5. Notifications

Recommendation: in-app notifications first; email reminders next.
WhatsApp integration only after provider and template requirements are
understood. Question: Which channel does the team want for operational
reminders?

### 6. Brand-level access

Recommendation: account managers see assigned brands; production roles
see assigned work; finance sees finance records; owner/admin see all.
Question: Should every internal team member be able to view all brand
content?

### 7. Package model

Recommendation: retain effective-dated package history so monthly fee
and deliverable commitments can change without rewriting past periods.
Question: Are package contents and monthly fees fixed per client or
negotiated monthly?

## Decision log

| ID | Decision | Status | Date | Notes |
|---|---|---|---|---|
| D-001 | Internal-only MVP | Accepted | 2026-12-17 | Client portal deferred |
| D-002 | Track revenue and expenses | Accepted | 2026-12-17 | Separate finance entities |
| D-003 | Use 10 placeholders | Accepted | 2026-12-17 | BR01–BR10 |
| D-004 | Modular monolith | Recommended | 2026-12-17 | Revisit only when needed |
| D-005 | Deliverable counting rule | Pending | — | Confirm contract semantics |
| D-006 | Firebase / Firestore | Accepted | 2026-12-17 | Firestore, Auth, Storage, Functions and Emulator Suite |
