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
  Initial data store     PostgreSQL
  Frontend               Next.js + TypeScript
  ORM                    Prisma
  MVP client portal      Out of scope

## Recommended decisions pending confirmation

### 1. Authentication

Recommendation: invitation-only authentication using Auth.js or a
managed identity provider. Question: Does TCU already use Google
Workspace or Microsoft 365 for team accounts?

### 2. File storage

Recommendation: S3-compatible private storage for invoices, receipts,
drafts, and final exports; keep very large raw footage in an existing
drive and store secure links. Question: Where does TCU currently store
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

  ---------------------------------------------------------------------------
  ID             Decision        Status         Date           Notes
  -------------- --------------- -------------- -------------- --------------
  D-001          Internal-only   Accepted       2026-12-17     Client portal
                 MVP                                           deferred

  D-002          Track both      Accepted       2026-12-17     Separate
                 revenue and                                   finance
                 expenses                                      entities

  D-003          Use 10          Accepted       2026-12-17     BR01--BR10
                 placeholders                                  

  D-004          Modular         Recommended    2026-12-17     Revisit only
                 monolith                                      when needed

  D-005          Deliverable     Pending        ---            Confirm
                 counting rule                                 contract
                                                               semantics
  ---------------------------------------------------------------------------
