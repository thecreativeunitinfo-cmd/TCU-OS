# Technical Architecture

## TCU Agency OS — Firebase / NoSQL Edition

## 1. Architecture overview

Use a modular monolith with Next.js App Router and Firebase. Firestore is the primary NoSQL document database. Firebase Authentication handles identity, Cloud Storage stores files, and Cloud Functions (or scheduled server jobs) handles trusted background work.

```text
Browser
  |-- Next.js App Router (React / TypeScript)
  |     |-- Firebase Client SDK: Auth, Firestore listeners, Storage uploads
  |     |-- Feature modules and UI
  |
  v
Trusted server boundary
  |-- Next.js route handlers / server actions
  |-- Firebase Admin SDK
  |-- Domain services + Zod validation + RBAC checks
  |
  +----> Cloud Firestore (documents, query indexes, read models)
  +----> Cloud Storage (private assets, invoices, receipts)
  +----> Cloud Functions / Cloud Scheduler (reminders, rollups, recurring work)
  +----> Email / messaging provider (optional)
```

## 2. Recommended technology choices

| Layer | Recommendation | Rationale |
|---|---|---|
| Web framework | Next.js App Router | Full-stack TypeScript and server rendering |
| Language | TypeScript | Shared types and safer refactoring |
| UI | Tailwind CSS + accessible primitives | Consistent, fast interface |
| Database | Cloud Firestore (Native mode) | Managed NoSQL document database; realtime listeners and flexible documents |
| Authentication | Firebase Authentication | Email/password or Google sign-in; invitation-only onboarding |
| File storage | Firebase Cloud Storage | Private media, receipts, exports and controlled downloads |
| Server SDK | Firebase Admin SDK | Trusted server-side reads/writes and custom claims |
| Validation | Zod | Validate all forms, callable functions and API inputs |
| Background jobs | Cloud Functions + Cloud Scheduler | Reminders, recurring plans and aggregation jobs |
| Monitoring | Firebase/Google Cloud logs + error tracking | Production diagnostics |
| Testing | Vitest, Firebase Emulator Suite, Playwright | Unit, rules, integration and end-to-end coverage |

## 3. Architectural principles

1. Firestore is not a relational database: model documents around the screens and access patterns that the app needs.
2. Use top-level collections for entities that need independent filtering, sorting, pagination or reporting. Use subcollections for bounded child data that is normally read with a parent.
3. Denormalize small display fields (for example `brandName`, `assigneeName`, `contentTitle`) into operational documents to avoid repeated reads. Update duplicated values through trusted domain services.
4. Keep canonical records separate from dashboard/read-model summaries. Summaries are derived and can be rebuilt.
5. Every business document carries `organizationId`; every query and server service scopes by organization and permissions.
6. Enforce access twice: Firestore Security Rules for client SDK access, and server-side RBAC for Admin SDK operations. Admin SDK bypasses Firestore rules.
7. Use Firestore transactions for atomic read-modify-write operations and batched writes for independent multi-document writes. Keep transactions short and retry-safe.
8. Never rely on client-supplied totals, roles, ownership, or status transitions. Recalculate sensitive values in trusted code.
9. Store money as integer paise with explicit currency; never use floating-point arithmetic.
10. Store timestamps as Firestore Timestamp in UTC; display using `Asia/Kolkata` by default.
11. Use soft archival for operational records with historical value. Avoid cascading deletes.
12. Record append-only audit events for approvals, finance, permissions and critical status changes.
13. Avoid unbounded arrays and unbounded subcollections embedded in a single document. Keep comments, payments, metrics and audit events as separate documents.
14. Design every list screen with a known query, sort order, pagination strategy and required composite index before implementation.

## 4. Firestore collection layout

```text
organizations/{organizationId}
  members/{uid}
  settings/general
  brands/{brandId}
  brandContacts/{contactId}
  contentItems/{contentId}
  shoots/{shootId}
  productionTasks/{taskId}
  approvals/{approvalId}
  approvalFeedback/{feedbackId}
  publications/{publicationId}
  publicationMetrics/{metricId}
  deliverablePlans/{planId}
  invoices/{invoiceId}
  payments/{paymentId}
  expenses/{expenseId}
  communications/{communicationId}
  fileAssets/{fileId}
  notifications/{notificationId}
  auditEvents/{eventId}
  dashboardSummaries/{summaryId}
  monthlyBrandStats/{brandId_YYYY_MM}

users/{uid}  (minimal profile; no sensitive business data)
```

The paths above are illustrative. Either use organization subcollections consistently or top-level collections with `organizationId`; do not mix both patterns casually. For this product, organization-scoped subcollections are recommended because there is one TCU organization in the MVP and the path itself makes tenant scope explicit. Use a top-level `users` profile only where a profile is needed across memberships.

For cross-entity references, store document IDs as strings (`brandId`, `contentId`, `assigneeId`) rather than embedding whole documents. Firestore does not enforce foreign keys, so trusted services must validate that referenced documents exist and belong to the same organization.

## 5. Module boundaries

- Identity & Organization: Firebase Auth users, organization member documents, roles and settings.
- Brand Management: brand profiles, contacts and effective-dated packages.
- Content: briefs, formats, platforms, campaigns and deliverables.
- Production: shoots, crew assignments, tasks and asset handoffs.
- Review: internal review, client approval records and revisions.
- Publishing: scheduled publications, URLs and performance metrics.
- Work Management: assignments, deadlines and workload.
- Communications: client interaction logs and follow-ups.
- Finance: invoices, invoice lines, payments, expenses and receipts.
- Reporting: precomputed dashboard summaries and exports.
- Audit: append-only event records for sensitive changes.

## 6. Data flow example: content to publication

1. Account Manager creates a content document under the TCU organization.
2. Content Strategist adds brief, platform and target date.
3. Manager creates or links a shoot by storing its ID and a small display snapshot.
4. Crew completes shoot and attaches raw-footage metadata or a secure external-drive link.
5. Editor receives a production task and attaches draft metadata.
6. Internal reviewer approves or requests revision through a trusted server action.
7. Client approval is recorded as a separate review step where required.
8. Publisher creates one publication document per platform placement.
9. Publisher records actual publish date and post URL.
10. Metrics are appended as dated metric documents or update a current snapshot.
11. A trusted function updates the monthly brand summary and deliverable progress.

## 7. Data access patterns

- Use Firebase Client SDK for permitted realtime UI reads and uploads where Security Rules fully express the access policy.
- Use Next.js server actions/route handlers with Firebase Admin SDK for privileged operations: roles, finance, invoice issuance, payment recording, approval decisions, audit writes and aggregation.
- Every Admin SDK operation must call a shared authorization helper; Admin SDK bypasses Firestore Security Rules.
- Scope all reads by organization path and verify brand/task assignment for restricted roles.
- Use cursor pagination (`startAfter`) with deterministic ordering (for example `createdAt` plus document ID).
- Avoid broad collection scans and client-side filtering of large datasets.
- Keep realtime listeners focused on small, visible datasets; unsubscribe when views unmount.
- Use DTOs at server boundaries; do not expose Admin SDK objects or secrets.
- Create composite indexes from actual query patterns and commit `firestore.indexes.json` to source control.

## 8. Firestore transaction and consistency strategy

Firestore transactions are atomic but have document/size/latency limits and may retry. Use them for operations such as recording a payment and updating invoice balance/status, or making an approval decision and appending its audit event. Read all required documents before writes, avoid external API calls inside transactions, and make callbacks deterministic.

For operations touching many independent documents, use batched writes or a background job. For large imports, use BulkWriter from a trusted server environment. Do not treat Firestore as supporting arbitrary SQL joins or cross-document cascading constraints.

Derived totals (invoice paid amount, outstanding balance, monthly deliverable progress, dashboard counts) should be maintained by trusted services/functions and be repairable by scheduled reconciliation jobs. Prefer transactionally maintained invoice totals; dashboard aggregates may be eventually consistent.

## 9. File handling

Use Firebase Cloud Storage for logos, briefs, draft/final exports, invoice PDFs, receipts and small attachments. Store file metadata in `fileAssets` documents: `storagePath`, filename, MIME type, byte size, category, related entity IDs, uploader UID and timestamps. Do not store permanent public download URLs in Firestore. Generate authenticated downloads or short-lived access URLs after authorization. Use Storage Rules, size limits and MIME allowlists. Very large raw footage should remain in a dedicated shared drive or media platform; store a controlled link and metadata rather than proxying it through Next.js.

## 10. Background jobs

Use Cloud Functions and Cloud Scheduler for:
- Daily overdue task and follow-up digest.
- Upcoming shoot reminders.
- Pending approval reminders.
- Invoice due/overdue reminders.
- Monthly deliverable period creation.
- Monthly reporting snapshots and reconciliation.

Jobs must be idempotent, retry-safe and observable. Use deterministic job keys or processed-event markers to prevent duplicate notifications and duplicate financial writes.

## 11. Reporting strategy

Firestore is optimized for document access patterns, not ad-hoc joins. Build dashboard read models such as `dashboardSummaries` and `monthlyBrandStats` using trusted functions. Define metric semantics centrally. For export-heavy or exploratory reporting, periodically export data to BigQuery or generate controlled CSV reports; do not attempt complex multi-collection joins in the browser.

## 12. Scalability path

Initial: one Next.js app, one Firebase project per environment, Firestore, Firebase Auth, Cloud Storage and scheduled functions.

Later, if required: add BigQuery for analytics, dedicated media processing, task queues, a client portal with strict brand-level rules, or separate services. Do not introduce microservices for the initial 10-brand workload.

## 13. Suggested code organization

```text
src/
  app/
  components/
  features/
    brands/ content/ production/ approvals/ publishing/
    tasks/ finance/ communications/ reports/
  server/
    firebase-admin/ services/ repositories/ permissions/ jobs/
  lib/
    firebase-client/ validation/ formatting/ dates/
  types/
functions/                 # Cloud Functions (if maintained separately)
firestore.rules
firestore.indexes.json
storage.rules
firebase.json
 tests/
```

## 14. Environment separation

Use separate Firebase projects for development, staging and production. Never point local development or preview deployments at production data. Use Firebase Emulator Suite for Auth, Firestore, Storage and Functions during local development and automated tests.
