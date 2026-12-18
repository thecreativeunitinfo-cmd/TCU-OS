# TCU Agency OS — Master Implementation Plan (Firebase NoSQL Edition)

> **Canonical Baseline:** This plan implements the **Firebase / Cloud Firestore (NoSQL)** architecture documented in [docs/TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/INDEX.md). The earlier relational draft in `docs/TCU_Agency_OS_Documentation/` is retained for historical reference only.

---

## 1. Executive Summary & Architectural Baseline

| Dimension | Baseline Decision | Reference |
|---|---|---|
| **Product** | Internal agency operations platform for The Creative Unit (TCU), displaying brand names without `BRxx` prefixes across the UI; no client portal in MVP | [PRD.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/PRD.md) |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, route skeletons + `next/dynamic` lazy loading, Lucide icons | [DESIGN.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/DESIGN.md) |
| **Backend Boundary** | Next.js Route Handlers / Server Actions + Firebase Admin SDK + Zod validation + `pdf-lib` invoice PDF export | [ARCHITECTURE.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/ARCHITECTURE.md) |
| **Database** | Cloud Firestore (Native mode, NoSQL) scoped under `organizations/{orgId}/...` | [DATABASE_SCHEMA.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/DATABASE_SCHEMA.md) |
| **Auth & RBAC** | Firebase Authentication (invitation-only) + HTTP-only session cookies + 11 roles (`OWNER`–`VIEWER`, `FREELANCER`) + deny-by-default Security Rules | [AUTH_RBAC.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/AUTH_RBAC.md) |
| **File Storage** | Cloudflare R2 (private S3-compatible bucket, short-lived presigned URLs via `/api/v1/files/*`, MIME/size rules) + external drive links for large raw footage | [SECURITY_PRIVACY.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/SECURITY_PRIVACY.md) |
| **Currency & Time** | Integer paise (`amountPaise`) with explicit ISO currency (`INR`), UTC Firestore `Timestamp`, `YYYY-MM-DD` date strings, `Asia/Kolkata` display | [DATABASE_SCHEMA.md](TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/DATABASE_SCHEMA.md) |

---

## 1.1 Current Implementation Status & Pending Work

| Phase / Track | Status | Scope Implemented |
|---|---|---|
| **Phase 0 — Discovery & Setup** | **Completed** | Next.js 15 + Tailwind v4 + Vitest + OpenNext/Cloudflare setup; Firebase Admin (`tcu-os`) & Cloudflare R2 bucket/CORS wired |
| **Phase 1 — Foundation** | **Completed** | Invitation-only Auth (`/login`, `/signup`), 11-role RBAC (including `FREELANCER`), `auditEvents` service, `AppShell`, Brand/Org settings (`TCU_BILLING_DEFAULTS`) |
| **Phase 2 — Brands & Content** | **Completed** | Brand directory & 19 TCU client brands, Brand detail/contacts/packages, Content pipeline & deliverable counting engine |
| **Phase 3 — Production & Approvals** | **Completed** | Shoots calendar & crew overlap detection, Production tasks & Team workload, Editing queue with R2 draft uploads, Internal & Client Approval queues |
| **Phase 4 — Publishing, Comms & Reports** | **Completed** | Publishing tracker & `mark-published`, append-only metric snapshots, Communications log & follow-ups, Read models (`dashboardSummaries`, `monthlyBrandStats`), Global Search, UTF-8 CSV exports |
| **Phase 5 — Finance & PDF Invoices** | **Completed** | Integer-paise Invoices, idempotent Firestore transactions for Partial Payments & Refunds, Internal Expenses + R2 receipts, Finance reconciliation, Print-to-PDF (`/print`) + binary `.pdf` export (`/pdf`) with TCU logo, Bank of Maharashtra & UPI details |
| **Phase 6 — Notifications, Automation & Hardening** | **Completed** | In-app notifications feed (`/account/notifications`, `/api/v1/account/notifications`), header live `<Bell>` unread popover, automatic triggers (task, approval, shoot, DM, meeting, role change), idempotent `Asia/Kolkata` Daily Ops Digest (`/api/v1/jobs/daily-digest` via `jobRuns/daily-digest_YYYY-MM-DD`) + overdue invoice transition, expanded `firestore.rules`, security headers |
| **Performance & UX** | **Completed** | Shimmer route `loading.tsx` skeletons with slow-network hint, `next/dynamic` code-splitting, Overview `<Suspense>` streaming, `DataTable` `IntersectionObserver` pagination, simplified 6-tab sidebar, Slate Atelier eye-comforting theme, PNG app icon (`/icon.png`, `/brand/tcu-icon.png`), smooth route transitions & personalized stacked-layer TCU loader, animated 404 page |
| **Phase 7 — Deployment Readiness, E2E & Ops** | **Completed & Deployed** | Deployed `firestore.rules` & `firestore.indexes.json` to `tcu-os`; created and deployed Cloudflare Pages project `tcu-os` (`https://tcu-os.pages.dev`) with production secrets (`ENABLE_AUTH=true`, `CRON_SECRET`, Firebase, R2); added `scripts/patch-protobuf-cloudflare.mjs` (`postinstall`), `scripts/build-pages.mjs`, Playwright E2E suite, CI workflows, `/api/v1/health`, `docs/OPERATIONS_RUNBOOK.md` |
| **Phase 8 — Simplification, 5-Role RBAC, Automation & Client Portal** | **Completed** | Simplified 6-tab UI & Dashboard; official 5 TCU RBAC roles (`FOUNDER_DIRECTOR`, `HR_MANAGER_PR`, `EVENT_FULLSTACK_DEV`, `UI_UX_GRAPHIC_DESIGNER`, `EXECUTIVE_MANAGER`) + `/people/team` Edit Access modal; open email/Google auth with `tcu-os.pages.dev` Firebase authorized domain & native Workers OAuth2 token fix; Brand Archive/Restore; Monthly Rollover automation (`/api/v1/jobs/monthly-rollover` + Finance modal); email integration removed in favor of in-app alerts; Shareable Client Approval Links (`/share/approvals/[token]`) |
| **Phase 9 — Org Chart Flowchart, Connect & Full Path Restructure** | **Completed** | Restructured codebase into `src/features/<domain>/{components,services}/`, grouped dashboard routes (`/brands/communications`, `/production/*`, `/finance/reports`, `/people/{team,connect}`, `/account/*`), and standardized `/api/v1/*` paths (no redirects); added interactive hierarchical Org Chart flowchart (`/people/team?tab=orgchart`) open to all active users with designation & contact details; added Dashboard Team & Org Chart preview card; added Connect messaging & Jitsi Meet video calls (`/people/connect`) with automated in-app alerts |

### Remaining User / Hosting Launch Actions

1. **Firebase Authorized Domains & Scheduled Digest Variable:**
   - Add `tcu-os.pages.dev` in **Firebase Console → Authentication → Settings → Authorized domains** for Google/Email login.
   - If you connect GitHub auto-deploys to the `tcu-os` Pages project, set **Build command** to `npm run pages:build` and **Output directory** to `.pages-dist` (kept separate from the `tcu` website Worker).
   - Set GitHub repository variable `APP_URL=https://tcu-os.pages.dev` and secret `CRON_SECRET` so `.github/workflows/daily-digest.yml` triggers daily at `09:00 Asia/Kolkata`.
2. **Backups & Billing Onboarding:**
   - Enable scheduled Firestore exports + staging restore drill per [OPERATIONS_RUNBOOK.md](OPERATIONS_RUNBOOK.md).
   - Populate Agency **GSTIN**, **PAN**, and **Street Address** in `/settings` (and client GSTINs/addresses per Brand), invite real team members via `/team`, and commit Phase 7 changes when ready.

---

## 2. Firebase NoSQL Database Design Summary

Firestore does not support SQL joins, foreign-key constraints, or automatic cascading deletes. Every collection is designed around screen query patterns, atomic transactions, and explicit authorization boundaries.

### 2.1 Collection Hierarchy

```text
organizations/{orgId}                     # Single MVP org ("tcu")
  ├── settings/general                    # Org name, timezone, currency, counting rules
  ├── members/{uid}                       # Source of truth for roles, assignedBrandIds, overrides, isActive
  ├── invitations/{invitationId}          # Invite tokens, target role, expiry, status
  ├── brands/{brandId}                    # Stable IDs BR01–BR10 (or auto ID + unique brandCode)
  ├── brandContacts/{contactId}           # Client contacts per brand
  ├── packages/{packageId}                # Package catalog templates
  ├── brandPackages/{brandPackageId}      # Effective-dated brand package & fee history
  ├── contentItems/{contentId}            # Top-level for cross-brand pipelines & calendars
  ├── shoots/{shootId}                    # Shoot schedules, bounded shotList/props/crew/contentIds
  ├── productionTasks/{taskId}            # Top-level for My Tasks / Team Workload / Overdue queries
  ├── approvals/{approvalId}              # Separate INTERNAL vs CLIENT approval records
  ├── approvalFeedback/{feedbackId}       # Append-only feedback items (never unbounded arrays)
  ├── publications/{publicationId}        # One document per content/platform placement
  ├── publicationMetrics/{metricId}       # Dated metric snapshots (reach, views, engagement)
  ├── deliverablePlans/{planId}           # Monthly targets map + derived deliveredCounts
  ├── invoices/{invoiceId}                # Embedded bounded lineItems + server-maintained paidPaise/outstandingPaise
  ├── payments/{paymentId}                # Idempotent payment records linked to invoiceId
  ├── expenses/{expenseId}                # Internal expenses (strictly separate from invoices)
  ├── communications/{communicationId}    # Brand client comms + pendingFrom + followUpAt
  ├── fileAssets/{fileId}                 # Storage metadata (storagePath, MIME, size, entity link)
  ├── notifications/{notificationId}      # User-targeted operational alerts
  ├── auditEvents/{eventId}             # Append-only audit trail (immutable to clients)
  ├── dashboardSummaries/{summaryId}      # Precomputed agency KPI read models
  └── monthlyBrandStats/{brandId_YYYY_MM} # Precomputed per-brand monthly deliverable & finance rollups

users/{uid}                               # Minimal cross-membership profile (displayName, email, photoURL)
```

### 2.2 Non-Negotiable NoSQL Engineering Rules

1. **String ID References + Server Validation:** Store canonical string IDs (`brandId`, `contentId`, `assigneeId`). Admin SDK services must verify referenced docs exist and belong to the same `organizationId` before writing.
2. **Controlled Denormalization:** Embed lightweight display caches (`brandName`, `contentTitle`, `assigneeName`, `latestApprovalStatus`) on operational documents for single-query list views. Propagate renames (e.g., brand display name change) via trusted background functions/batches.
3. **Bounded Arrays Only:** Keep arrays small and fixed (`platforms`, `hashtags`, `crew`, `assignedBrandIds`, invoice `lineItems` capped by schema). Never append unbounded lists (feedback, metrics, payments, audit logs) inside a parent document.
4. **Atomic Transactions for Critical State:** Use Firestore transactions for:
   - Payment creation + invoice `paidPaise` / `outstandingPaise` / `status` update + idempotency check + audit event.
   - Approval decision (`APPROVED` / `REVISION_REQUIRED` / `REJECTED`) + feedback creation + `contentItems` status/revision update + audit event.
5. **Derived Read Models + Reconciliation:** Maintain `dashboardSummaries` and `monthlyBrandStats` in trusted functions/services, display `generatedAt`, and schedule periodic reconciliation jobs to recompute from canonical collections.
6. **Soft Archival:** Never hard-delete operational or financial records; set `archivedAt` so historical reports and audit trails remain intact.

### 2.3 Required Composite Indexes (`firestore.indexes.json`)

Every list, board, queue, and calendar query must have an explicit composite index committed to source control:

| Collection | Index Fields | Supporting Screen / Query |
|---|---|---|
| `brands` | `status ASC, name ASC` | Brand Directory filtered by status |
| `contentItems` | `brandId ASC, workflowStatus ASC, targetPublishDate ASC` | Brand Content Pipeline & Calendar |
| `contentItems` | `ownerId ASC, targetPublishDate ASC` | My Content view |
| `productionTasks` | `assigneeId ASC, status ASC, dueAt ASC` | My Tasks & Team Workload |
| `productionTasks` | `status ASC, dueAt ASC` | Overdue / Unassigned task queues |
| `shoots` | `startsAt ASC, status ASC` | Agency Shoot Calendar |
| `shoots` | `brandId ASC, startsAt ASC, status ASC` | Brand Shoot Calendar |
| `approvals` | `status ASC, submittedAt ASC` | Internal & Client Approval Queues |
| `approvals` | `brandId ASC, status ASC, submittedAt ASC` | Brand Approvals Tab |
| `publications` | `status ASC, scheduledAt ASC` | Publishing Calendar |
| `publications` | `brandId ASC, status ASC, scheduledAt ASC` | Brand Publishing Tab |
| `invoices` | `status ASC, dueAt ASC` | Overdue & Pending Receivables |
| `invoices` | `brandId ASC, billingPeriodStart DESC` | Brand Billing History |
| `expenses` | `incurredAt DESC, category ASC` | Expenses Ledger |
| `communications` | `status ASC, followUpAt ASC` | Follow-up Attention Queue |
| `auditEvents` | `entityType ASC, entityId ASC, createdAt DESC` | Entity Activity / Audit Timeline |

---

## 3. Target Repository Layout

When scaffolding the application at `d:\TCU Ops\`, align with the structure defined in `ARCHITECTURE.md` and `README.md`:

```text
tcu-agency-os/ (workspace root: d:\TCU Ops)
├── docs/                                   # Existing documentation packs + this plan
├── firebase.json                           # Copied/adapted from docs/.../firebase.json
├── firestore.rules                         # Deny-by-default -> incremental scoped rules
├── firestore.indexes.json                  # Composite indexes per query pattern
├── storage.rules                           # Private bucket rules (MIME/size/membership)
├── .env.example                            # Public client config + server-only Admin SDK vars
├── src/
│   ├── app/
│   │   ├── (auth)/                         # Sign-in, invite acceptance, session handling
│   │   ├── (dashboard)/                    # Protected AppShell routes
│   │   │   ├── overview/
│   │   │   ├── brands/
│   │   │   ├── content/
│   │   │   ├── shoots/
│   │   │   ├── editing/
│   │   │   ├── approvals/
│   │   │   ├── publishing/
│   │   │   ├── tasks/
│   │   │   ├── finance/
│   │   │   ├── team/
│   │   │   ├── communications/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   └── api/v1/                         # RESTful / validated JSON endpoints
│   ├── components/
│   │   ├── ui/                             # Accessible primitives
│   │   ├── layout/                         # AppShell, Sidebar, Topbar, Breadcrumbs
│   │   ├── data-table/                     # Paginated DataTable, FilterBar
│   │   └── domain/                         # StatusBadge, PriorityBadge, CurrencyDisplay, etc.
│   ├── features/                           # Feature modules (brands, content, production, finance, reporting)
│   ├── server/
│   │   ├── firebase-admin/                 # Admin SDK singleton, session verification
│   │   ├── permissions/                    # RBAC matrix evaluator & brand-scope guards
│   │   ├── repositories/                   # Typed Firestore data accessors
│   │   ├── services/                       # Business rules, transactions, audit writer
│   │   └── jobs/                           # Reconciliation & rollup helpers
│   ├── lib/
│   │   ├── firebase-client/                # Client SDK init + emulator wiring
│   │   ├── validation/                     # Shared Zod schemas & DTOs
│   │   ├── money/                          # Integer paise arithmetic & INR formatting
│   │   └── dates/                          # Asia/Kolkata formatting & YYYY-MM-DD helpers
│   └── types/                              # Shared TypeScript interfaces & status unions
├── functions/                              # Firebase Cloud Functions & Cloud Scheduler triggers
├── scripts/                                # Seed scripts (BR01–BR10), idempotent migrations
└── tests/
    ├── unit/                               # Vitest business logic & money tests
    ├── rules/                              # @firebase/rules-unit-testing Firestore/Storage tests
    ├── integration/                        # Admin SDK + Emulator Suite repository/API tests
    └── e2e/                                # Playwright full workflow smoke tests
```

---

## 4. Phased Implementation Roadmap

### Phase 0 — Discovery, Decisions & Workspace Setup

**Goal:** Lock open product decisions and establish local/staging Firebase & Next.js tooling.

1. **Resolve Pending Decisions (`DECISIONS.md`):**
   - Auth sign-in method: Google Workspace sign-in vs. invited email/password (or both), plus MFA policy for `OWNER`, `ADMIN`, `FINANCE`.
   - Deliverable counting rule (`D-005`): Confirm default (`1 creative asset = 1 deliverable` when `PUBLISHED`, unless contract specifies per-platform).
   - Invoice/tax scope: Line-item tax fields vs. external GST PDF attachment.
   - Raw footage external storage convention (Google Drive / Frame.io controlled links).
   - Initial notification channel (in-app first, email reminders second).
   - Brand visibility scope (`assignedBrandIds` restriction vs. agency-wide read for non-finance roles).
2. **Firebase & Repo Initialization:**
   - Create separate Firebase projects: `tcu-agency-os-dev`, `tcu-agency-os-staging`, `tcu-agency-os-prod`.
   - Enable Firestore (Native mode, `asia-south1` Mumbai recommended for `Asia/Kolkata` users), Firebase Auth, Cloud Storage, and Cloud Functions.
   - Initialize Next.js (App Router, TypeScript, Tailwind CSS), ESLint, Prettier, Vitest, Playwright, and `firebase-tools`.
   - Promote starter `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`, and `.env.example` from `docs/TCU_Agency_OS_Documentation_Firebase/tcu-agency-os-docs/` to workspace root.
   - Configure CI pipeline: `lint`, `typecheck`, `vitest`, emulator rules tests, and `next build`.

**Exit Criteria:**
- Open items in `DECISIONS.md` signed off or explicitly deferred.
- Local Firebase Emulator Suite (`auth:9099`, `firestore:8080`, `storage:9199`, `functions:5001`, `ui:4000`) boots cleanly and connects to Next.js.

---

### Phase 1 — Foundation: Schemas, Auth, RBAC, Audit & Shell

**Goal:** Build the secure operational backbone before any feature screen.

1. **Shared Types, Zod Schemas & Value Utilities:**
   - Implement `src/lib/money/` (exact integer paise math, `formatINR()`, currency validation, zero-float guard).
   - Implement `src/lib/dates/` (`YYYY-MM-DD` validation, UTC `Timestamp` conversion, `Asia/Kolkata` display).
   - Implement Zod schemas (`src/lib/validation/`) for all Firestore entities (`Organization`, `Member`, `Brand`, `BrandContact`, `Package`, `BrandPackage`, `ContentItem`, `Shoot`, `ProductionTask`, `Approval`, `ApprovalFeedback`, `Publication`, `PublicationMetric`, `DeliverablePlan`, `Invoice`, `Payment`, `Expense`, `Communication`, `FileAsset`, `AuditEvent`, `Notification`) including `schemaVersion`.
2. **Authentication & Invitation-Only Onboarding:**
   - Configure Firebase Auth + server-side HTTP-only session cookie endpoints (`/api/v1/auth/session`, `/api/v1/auth/logout`, `/api/v1/auth/me`).
   - Implement invitation flow (`POST /api/v1/people/invitations`, invite acceptance, `PATCH /api/v1/people/users/:userId` for role/active state).
   - Deactivation syncs `members/{uid}.isActive = false` and revokes Firebase Auth refresh tokens / disables user (`admin.auth().revokeRefreshTokens` + `updateUser(uid, { disabled: true })`).
3. **RBAC & Dual Security Enforcement:**
   - Implement central RBAC policy engine (`src/server/permissions/`) mapping all 10 roles (`OWNER`, `ADMIN`, `OPS_MANAGER`, `ACCOUNT_MANAGER`, `CONTENT_STRATEGIST`, `PRODUCTION`, `EDITOR`, `PUBLISHER`, `FINANCE`, `VIEWER`) and `assignedBrandIds` + explicit permission overrides.
   - Implement `firestore.rules` & `storage.rules`: deny-by-default; allow narrowly scoped client reads only where brand/role rules can be enforced cleanly; keep finance, approvals decisions, role edits, and audit logs strictly server-only.
   - Write `@firebase/rules-unit-testing` suite covering cross-brand IDOR attempts, finance denial for production roles, and audit immutability.
4. **Audit Service & Core UI Shell:**
   - Build `auditService.recordEvent()` (append-only `auditEvents/{eventId}` with `actorUserId`, `entityType`, `entityId`, `action`, `before`, `after`, correlation ID, `createdAt`).
   - Build `AppShell`, `Sidebar`, `Topbar`, `Breadcrumbs`, `StatusBadge`, `PriorityBadge`, `DataTable`, `FilterBar`, `EmptyState`, `ConfirmDialog`, `PermissionGate` (UI convenience only).
5. **Idempotent Seed Script (`scripts/seed.ts`):**
   - Seed `organizations/tcu`, `settings/general`, initial packages, admin bootstrap user, and 10 placeholder brands `BR01`–`BR10` (`status: "ONBOARDING"` or `"ACTIVE"`).

**Exit Criteria:**
- Uninvited users cannot sign in; deactivated users lose access immediately.
- Security Rules tests pass against Emulator Suite.
- `BR01`–`BR10` seeded idempotently; shared shell renders with role-aware navigation.

---

### Phase 2 — Brand Directory, Packages, Content Pipeline & Monthly Deliverables

**Goal:** Enable brand management, monthly planning, and full content lifecycle tracking.

1. **Brand Management (`/brands`, `/api/v1/brands`):**
   - Brand Directory table with search (name/`brandCode`), status/manager/package filters, cursor pagination, and Add/Edit Brand flows.
   - Brand Overview detail screen with summary header and tabs (`Overview`, `Content`, `Calendar`, `Production`, `Approvals`, `Publishing & Performance`, `Finance` [gated], `Communications`, `Files / Links`).
   - Brand Contacts (`brandContacts`) & effective-dated `brandPackages` history.
   - Archive workflow (`POST /api/v1/brands/:brandId/archive`) preserving all historical records.
   - Background/service synchronization when `brand.name` updates to refresh denormalized `brandName` on active docs.
2. **Content Workspace (`/content`, `/api/v1/content`):**
   - Content CRUD with `brandId` validation, `contentType` (`REEL`, `CAROUSEL`, `STORY`, `STATIC_POST`, `OTHER`), multi-platform selection, brief, reference URLs, caption, CTA, priority, owner, `plannedDate`, `targetPublishDate`.
   - Views: Kanban Board by `workflowStatus`, Sortable Table, Calendar, and "My Content".
   - Content Detail view aggregating linked shoots, tasks, editing/review timeline, approvals, publications, and activity history.
   - State transition guard enforcing valid `workflowStatus` transitions (`BACKLOG` → `PLANNED` → `IN_PRODUCTION` → `IN_REVIEW` → `APPROVED` → `READY_TO_PUBLISH` → `PUBLISHED`, plus `REVISION` reopen and `CANCELLED` with reason).
3. **Monthly Deliverable Plans (`/api/v1/brands/deliverable-plans`):**
   - Plan CRUD per brand and billing period (`periodStart`, `periodEnd`, `targets` map by content type).
   - Deliverable counting engine honoring the configured counting rule (`CREATIVE` vs per-placement) and authorized manual delivery exceptions (requiring reason + actor + audit event).
   - Progress calculation (`target`, `delivered`, `remaining`, `completionPercent` with zero-target guard) and pacing warning.

**Exit Criteria:**
- Users can rename `BR01`–`BR10` without altering `brandCode`.
- Content plans, filters, board/table/calendar views, and monthly target-vs-delivered calculations pass integration tests.

---

### Phase 3 — Production: Shoots, Tasks, Editing Queue & Approvals

**Goal:** Coordinate shoots, crew, tasks, editing drafts, and auditable internal/client approvals.

1. **Shoot Management (`/shoots`, `/api/v1/production/shoots`):**
   - Shoot CRUD linked to one brand and `contentIds[]`, with `startsAt`, `endsAt`, `timezone`, `location`, `shootType`, `shotList[]`, `props[]`, `crew[]`, and `rawFootage` handoff link.
   - Calendar (month/week/agenda) and Shoot Detail views.
   - Server-side & UI **crew scheduling conflict detector** warning when a crew member has overlapping `startsAt`–`endsAt` shoots.
   - Cancelling a shoot does not silently cancel linked `contentItems`.
2. **Production Tasks & Team Workload (`/tasks`, `/team`, `/api/v1/tasks`):**
   - Task CRUD linked to `brandId` and optionally `contentId` / `shootId` (`NOT_STARTED`, `IN_PROGRESS`, `REVIEW`, `BLOCKED`, `REVISION`, `COMPLETED`).
   - Enforce blocker note when status is `BLOCKED`; enforce `completedAt` and actor on completion (`POST /api/v1/tasks/:taskId/complete`).
   - Views: `My Tasks`, `All Tasks`, `Board by Status`, `Calendar`, `Overdue`, `Unassigned`, and `Team Workload` (open, overdue, due in 7 days, optional `estimatedMinutes`).
3. **Editing Queue & File Assets (`/editing`, `/api/v1/files`):**
   - Editing Queue grouped by status with "My Queue" filter for editors and cross-brand/overdue filters for managers.
   - Cloud Storage signed upload/download flow (`POST /api/v1/files/upload-url`, `POST /api/v1/files/complete`, `GET /api/v1/files/:fileId/download-url`) validating MIME type, extension, byte size, and entity-level permission before issuing short-lived URLs.
4. **Approvals Workflow (`/approvals`, `/api/v1/production/approvals`):**
   - Two distinct queues: **Internal Review** (`INTERNAL`) and **Client Approval** (`CLIENT`, logged internally by Account Manager/Director).
   - Submit draft for review (`POST /api/v1/production/approvals`), append feedback (`approvalFeedback/{feedbackId}`), and decide (`POST /api/v1/production/approvals/:approvalId/decisions`).
   - **Firestore Transaction** on decision: validates reviewer permission, requires non-empty feedback for `REVISION_REQUIRED` or `REJECTED`, updates approval status + `decidedAt`, increments `revisionNumber` & returns content to `IN_PRODUCTION` on revision (or advances on approval), writes `approvalFeedback`, and appends `auditEvents` record.

**Exit Criteria:**
- A deliverable moves cleanly from shoot → editing task → internal review → revision → client approval without losing feedback history.
- Crew overlap warnings, task blocker rules, and approval transaction integrity verified in tests.

---

### Phase 4 — Publishing, Performance Metrics, Dashboard & Search

**Goal:** Separate scheduled vs. published delivery, capture insights, and deliver the Overview Dashboard.

1. **Publishing Tracker & Metrics (`/publishing`, `/api/v1/production/publications`):**
   - Create one `publications/{publicationId}` document per content/platform placement (`DRAFT`, `SCHEDULED`, `PUBLISHED`, `MISSED`, `CANCELLED`).
   - Calendar and list views clearly distinguishing `SCHEDULED` vs `PUBLISHED` (passing `scheduledAt` never auto-marks a post published).
   - `POST /api/v1/production/publications/:publicationId/mark-published` requires actual `publishedAt`, `postUrl`, and `publishedById`; triggers deliverable progress recalculation.
   - `POST /api/v1/production/publications/:publicationId/metrics` appends `publicationMetrics/{metricId}` snapshots (`reach`, `views`, `likes`, `comments`, `shares`, `saves`, `storyFrames`, `source`) without overwriting publication metadata; calculates explicit engagement rate only when `reach > 0`.
2. **Client Communications Log (`/communications`, `/api/v1/brands/communications`):**
   - Log interactions by channel (`WHATSAPP`, `EMAIL`, `CALL`, `MEETING`, `OTHER`), `pendingFrom` (`TCU`, `CLIENT`, `VENDOR`, `NONE`), `followUpAt`, and resolution status.
   - Attention highlighting for follow-ups due today or overdue.
3. **Read Models, Overview Dashboard, Global Search & CSV Exports (`/overview`, `/reports`, `/api/v1/dashboard`, `/api/v1/finance/reports`):**
   - Build `dashboardSummaries` and `monthlyBrandStats` updater services + reconciliation helper.
   - Overview Dashboard KPI strip (Active Brands, Content in Production, Pending Approvals, Published This Month, Outstanding Receivables [finance-gated], Expenses This Month [finance-gated]) with drill-down links to filtered views, plus pipeline, upcoming shoots/posts, overdue tasks/follow-ups, team workload snapshot, and recent activity feed.
   - Permission-aware Global Search across brands, content, tasks, shoots, invoices (gated), and communications.
   - UTF-8 CSV exports respecting active filters, RBAC permissions, and `Asia/Kolkata` timestamp metadata.

**Exit Criteria:**
- Dashboard KPIs reconcile exactly against canonical Firestore collections.
- Scheduled vs. published distinction and deliverable progress counts pass QA scenarios.

---

### Phase 5 — Finance Module: Invoices, Partial Payments & Expenses

**Goal:** Deliver exact-precision client billing, collections, and separate internal expense tracking.

1. **Invoices (`/finance/invoices`, `/api/v1/finance/invoices`):**
   - Server-only Admin SDK routes restricted to `OWNER`, `ADMIN`, `FINANCE` (plus configurable `OPS_MANAGER` / `ACCOUNT_MANAGER` read policy).
   - Invoice draft creation with bounded `lineItems[]` (`quantity`, `unitAmountPaise`), tax fields, billing period, and server-calculated `subtotalPaise`, `taxPaise`, `totalPaise`, `outstandingPaise` (never trusting client totals).
   - Issue workflow (`POST /api/v1/finance/invoices/:invoiceId/issue`) sets `issuedAt`, `dueAt`, `status: "ISSUED"`, and writes audit event.
   - Invoice PDF attachment via private Cloud Storage + authorized signed download URL.
2. **Partial Payments & Idempotency (`/api/v1/finance/invoices/:invoiceId/payments`):**
   - Validate invoice state (`ISSUED` / `PARTIALLY_PAID` / `OVERDUE`), currency match, positive `amountPaise`, and overpayment guard (`amountPaise <= outstandingPaise`).
   - Use deterministic `idempotencyKey` document (e.g., `organizations/{orgId}/paymentIdempotency/{key}`) inside a **Firestore transaction** to:
     - Prevent duplicate payment creation on network retries.
     - Create `payments/{paymentId}`.
     - Update `invoices/{invoiceId}` (`paidPaise`, `outstandingPaise`, `status` → `PARTIALLY_PAID` or `PAID`).
     - Append `auditEvents` record.
   - Explicit refund / credit note action (never mutating historical payment amounts).
3. **Internal Expenses (`/finance/expenses`, `/api/v1/finance/expenses`):**
   - Strictly separate from client invoices; supports `category`, `vendorOrPayee`, `incurredAt`, `amountPaise`, `paymentMethod`, `status` (`PLANNED`, `PENDING`, `PAID`, `CANCELLED`), `paidById`, optional `brandId` attribution, and private receipt file upload.
4. **Finance Reporting & Overdue/Reconciliation Jobs (`/finance`, `/api/v1/finance/summary`):**
   - Separate display of Invoiced Value, Collected Cash, Outstanding Receivables, Overdue Receivables, Paid Expenses, and Net Recorded Cash Movement (`collected - paid expenses`, explicitly labeled non-statutory).
   - Scheduled job / query to transition unpaid past-due invoices to `OVERDUE`.
   - Finance CSV exports (audit-logged) + invoice-to-payment balance reconciliation check.

**Exit Criteria:**
- Zero floating-point math in any monetary calculation; all finance unit cases in `TESTING_QA.md` pass.
- Duplicate idempotency keys never create duplicate payments; unauthorized roles receive `403`/`404` on all finance endpoints and Rules deny client access.

---

### Phase 6 — Cloud Functions, Notifications, Hardening & Pilot Rollout

**Goal:** Automate operational reminders, verify backups/security, and run the agency pilot.

1. **Cloud Functions & Scheduled Jobs (`functions/`):**
   - Daily `Asia/Kolkata` scheduled digest for overdue tasks, due/overdue client follow-ups, upcoming shoots, and pending approvals.
   - Scheduled invoice overdue check & reminder notifications.
   - Monthly deliverable period creation / rollover helper & `dashboardSummaries`/`monthlyBrandStats` reconciliation job.
   - All jobs idempotent using deterministic run keys (`jobKey_YYYY_MM_DD`).
2. **In-App Notifications (`notifications/{notificationId}`):**
   - Triggered on task assignment, approval submission/revision, shoot schedule changes, overdue items, and invoice reminders; mark-as-read support.
3. **Security, Backup & QA Hardening:**
   - Enable Firebase App Check (after testing) and strict CSP/security headers in `next.config`.
   - Configure scheduled Firestore exports to an isolated Cloud Storage bucket and perform a **staging restore drill** (`DEPLOYMENT.md` §4).
   - Execute full 18-step E2E Playwright smoke test (`TESTING_QA.md` §4) and complete the Release Checklist (`TESTING_QA.md` §5).
4. **Pilot & Full Rollout:**
   - Import real data for 1–2 pilot brands; run one full monthly operational + billing cycle with core team; resolve UX friction; roll out across all 10 brands (`BR01`–`BR10`).

**Exit Criteria:**
- Staging restore drill verified; all P0 acceptance criteria, RBAC matrix tests, and E2E smoke tests pass.

---

### Phase 7 — Post-MVP Enhancements (Backlog)

- Email & WhatsApp notification delivery (with template approval and digest preferences).
- Automated recurring monthly deliverable plan & draft invoice generation.
- Cloud drive integrations (Google Drive / Frame.io) & inline media previews.
- External Client Portal (`CLIENT` role with strict brand-scoped Firestore rules and dedicated security review).
- Social publishing platform integrations & automated insight syncing.
- Scheduled BigQuery export for multi-month profitability, capacity planning, and campaign analytics.

---

## 5. Verification & Release Gates

Every phase and PR must satisfy the following automated and operational gates:

1. **Static & Type Safety:** `eslint`, `tsc --noEmit`, Zod schema unit tests.
2. **Business Logic Unit Tests (Vitest):** Money arithmetic (paise), invoice/payment state machine, deliverable counting rules, content/task state transitions, date/timezone helpers.
3. **Security Rules Tests (`@firebase/rules-unit-testing`):** Verify deny-by-default rules, org scoping, `assignedBrandIds` enforcement, finance isolation, and append-only `auditEvents`.
4. **Integration Tests (Firebase Emulator Suite):** API route RBAC, Firestore transactions (payments, idempotency, approvals), Storage signed URL authorization.
5. **E2E Smoke Suite (Playwright):** Full lifecycle from Admin sign-in → Brand edit → Deliverable plan → Content → Shoot → Task/Edit → Internal & Client Approval → Publish & Metrics → Invoice & Partial Payment → Expense → Dashboard & Audit verification.
