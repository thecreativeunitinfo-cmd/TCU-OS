# Firestore Data Model

## TCU Agency OS — NoSQL Document Schema

This is a Firestore logical model, not a relational schema. Firestore has no joins, foreign-key enforcement or automatic cascading deletes. Documents are shaped around the application's query patterns. Validate references and maintain denormalized fields in trusted server code.

## 1. Conventions

- Database: Cloud Firestore, Native mode.
- Recommended root: `organizations/{organizationId}/...` for all TCU business data.
- Document IDs: Firestore auto IDs, except stable known IDs such as `BR01`–`BR10` where appropriate.
- Reference fields: store IDs as strings (`brandId`, `contentId`, `assigneeId`); use `DocumentReference` only if the team has a clear reason to standardize on it.
- Organization scope: include `organizationId` in each business document as a defense-in-depth field even when the path is organization-scoped.
- Timestamps: Firestore `Timestamp`, UTC; use server timestamps for `createdAt` and `updatedAt`.
- Dates without time: ISO date string `YYYY-MM-DD` (for billing periods and calendar-only dates).
- Money: integer paise (`amountPaise`) plus ISO currency, default `INR`.
- Statuses: validated string unions/enums in shared TypeScript types.
- Arrays: only for small bounded values (platforms, tags, short checklist); do not append unbounded activity, feedback or metrics arrays.
- Deletion: soft archive with `archivedAt`; no automatic cascade behavior.
- Denormalization: include small snapshots such as `brandName`, `contentTitle`, `assigneeName` when required for list views. Treat IDs as canonical and snapshots as display caches.

## 2. Collection layout

```text
organizations/{orgId}
  members/{uid}
  brands/{brandId}
  brandContacts/{contactId}
  packages/{packageId}
  brandPackages/{brandPackageId}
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
  auditEvents/{eventId}
  notifications/{notificationId}
  dashboardSummaries/{summaryId}
  monthlyBrandStats/{brandId_YYYY_MM}
users/{uid}
```

Keep collections top-level under the organization when they need global filters across brands (content, tasks, approvals, invoices). Use subcollections only for small child records whose lifecycle and access are naturally bounded by the parent. This keeps common queries simple while retaining organization scoping.

## 3. Document shapes

The fields below are representative. Add `createdAt`, `updatedAt`, `organizationId`, and archival metadata where applicable.

### `organizations/{orgId}`
```ts
{
  name: string,
  timezone: "Asia/Kolkata",
  defaultCurrency: "INR",
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### `organizations/{orgId}/members/{uid}`
```ts
{
  uid: string,
  displayName: string,
  email: string,
  role: "OWNER" | "ADMIN" | "OPS_MANAGER" | "ACCOUNT_MANAGER" |
        "CONTENT_STRATEGIST" | "PRODUCTION" | "EDITOR" | "PUBLISHER" |
        "FINANCE" | "VIEWER",
  assignedBrandIds: string[], // bounded for initial 10 brands
  permissions: string[],      // optional explicit overrides
  isActive: boolean,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### `users/{uid}`
Minimal profile shared across organization membership: `displayName`, `email`, `photoURL`, `createdAt`, `updatedAt`. Keep authorization roles in the organization member document and/or Firebase custom claims; never trust profile fields supplied by the browser.

### `brands/{brandId}`
```ts
{
  organizationId: string,
  brandCode: "BR01", // stable code; document ID may equal this
  name: string,      // initially Brand 01 ... Brand 10
  legalName?: string,
  logoFileId?: string,
  status: "ONBOARDING" | "ACTIVE" | "PAUSED" | "ARCHIVED",
  packageName?: string,
  monthlyFeePaise: number,
  currency: "INR",
  billingDay?: number,
  startDate?: string,       // YYYY-MM-DD
  renewalDate?: string,
  accountManagerId?: string,
  notes?: string,
  archivedAt?: Timestamp,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### `brandContacts/{contactId}`
`organizationId`, `brandId`, `brandName`, `name`, `designation`, `email`, `phone`, `isPrimary`, `notes`, timestamps.

### `packages/{packageId}` and `brandPackages/{brandPackageId}`
Package: `name`, `description`, `defaultFeePaise`, `currency`, `active`.
Brand package: `brandId`, `brandName`, `packageId`, `effectiveFrom`, `effectiveTo`, `feePaise`, `currency`, `deliverableRules` (small map keyed by content type). Preserve old package records for historical billing periods.

### `contentItems/{contentId}`
```ts
{
  organizationId: string,
  brandId: string,
  brandName: string,          // denormalized list display value
  contentCode: string,
  title: string,
  contentType: "REEL" | "CAROUSEL" | "STORY" | "STATIC_POST" | "OTHER",
  platforms: string[],        // bounded platform codes
  brief: string,
  referenceUrls: string[],
  caption?: string,
  cta?: string,
  hashtags?: string[],
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT",
  workflowStatus: "BACKLOG" | "PLANNED" | "IN_PRODUCTION" | "IN_REVIEW" |
                  "APPROVED" | "READY_TO_PUBLISH" | "PUBLISHED" | "CANCELLED",
  plannedDate?: string,
  targetPublishDate?: string,
  ownerId?: string,
  ownerName?: string,
  campaignName?: string,
  shootIds?: string[],         // bounded links; canonical shoot records remain separate
  latestApprovalStatus?: string, // denormalized summary only
  createdAt: Timestamp,
  updatedAt: Timestamp,
  archivedAt?: Timestamp
}
```

### `shoots/{shootId}`
`organizationId`, `brandId`, `brandName`, `title`, `shootType`, `startsAt`, `endsAt`, `timezone`, `location`, `status`, `shotList` (bounded array), `props` (bounded array), `crew` (bounded array of `{uid,name,responsibility}` for small crew), `contentIds` (bounded array), `rawFootage` (metadata/link), `notes`, `createdById`, timestamps.

### `productionTasks/{taskId}`
`organizationId`, `brandId?`, `brandName?`, `contentId?`, `contentTitle?`, `shootId?`, `title`, `description`, `taskType`, `assigneeId`, `assigneeName`, `createdById`, `status`, `priority`, `startDate?`, `dueAt?`, `completedAt?`, `estimatedMinutes?`, timestamps. Keep tasks in a top-level collection for workload queries.

### `approvals/{approvalId}`
`organizationId`, `brandId`, `brandName`, `contentId`, `contentTitle`, `reviewType: INTERNAL | CLIENT`, `reviewerId?`, `status: PENDING | APPROVED | REVISION_REQUIRED | REJECTED`, `submittedAt`, `decidedAt?`, `revisionNumber`, `draftFileId?`, `finalFileId?`, `draftUrl?`, `finalUrl?`, `createdAt`, `updatedAt`.

### `approvalFeedback/{feedbackId}`
`organizationId`, `approvalId`, `contentId`, `authorId`, `authorName`, `body`, `createdAt`. Store each feedback item as its own document; do not grow an array inside the approval document.

### `publications/{publicationId}`
One document per content/platform placement: `organizationId`, `brandId`, `brandName`, `contentId`, `contentTitle`, `platform`, `scheduledAt?`, `publishedAt?`, `publishedById?`, `status: DRAFT | SCHEDULED | PUBLISHED | MISSED | CANCELLED`, `postUrl?`, timestamps.

### `publicationMetrics/{metricId}`
`organizationId`, `publicationId`, `brandId`, `capturedAt`, `reach?`, `views?`, `likes?`, `comments?`, `shares?`, `saves?`, `storyFrames?`, `source: MANUAL | IMPORT | API`, `notes?`. Append periodic snapshots as separate documents; keep a latest-metrics summary on publication only if a screen needs it.

### `deliverablePlans/{planId}`
`organizationId`, `brandId`, `brandName`, `periodStart`, `periodEnd`, `status: DRAFT | ACTIVE | CLOSED`, `targets` map such as `{ REEL: {targetCount: 8, countingRule: "CREATIVE"} }`, `deliveredCounts` map (derived), timestamps. For more complex target history, split target entries into a subcollection.

### `invoices/{invoiceId}`
```ts
{
  organizationId: string,
  brandId: string,
  brandName: string,
  invoiceNumber: string,
  billingPeriodStart: string,
  billingPeriodEnd: string,
  issuedAt?: Timestamp,
  dueAt?: Timestamp,
  currency: string,
  lineItems: Array<{ description: string; quantity: number;
                     unitAmountPaise: number; lineTotalPaise: number }>,
  subtotalPaise: number,
  taxPaise: number,
  totalPaise: number,
  paidPaise: number,          // maintained by trusted transaction
  outstandingPaise: number,  // maintained by trusted transaction
  status: "DRAFT" | "ISSUED" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "CANCELLED",
  invoiceFileId?: string,
  notes?: string,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

Invoice line items are embedded because they are bounded and normally read with the invoice. If line items need independent editing/reporting, move them to `invoiceLines` documents. Enforce a maximum line-item count and Firestore document size limits.

### `payments/{paymentId}`
`organizationId`, `invoiceId`, `brandId`, `amountPaise`, `currency`, `paidAt`, `method`, `transactionReference`, `proofFileId?`, `status: SUCCESS | PENDING | FAILED | REFUNDED`, `recordedById`, `notes`, `idempotencyKey`, `createdAt`. Use a deterministic idempotency document or a transaction to prevent duplicate payment recording.

### `expenses/{expenseId}`
`organizationId`, `expenseCode`, `category`, `vendorOrPayee`, `description`, `incurredAt`, `amountPaise`, `currency`, `paymentMethod`, `status: PLANNED | PENDING | PAID | CANCELLED`, `paidById?`, `receiptFileId?`, `brandId?`, `brandName?`, `notes`, timestamps.

### `communications/{communicationId}`
`organizationId`, `brandId`, `brandName`, `contactId?`, `occurredAt`, `channel: WHATSAPP | EMAIL | CALL | MEETING | OTHER`, `summary`, `pendingFrom: TCU | CLIENT | VENDOR | NONE`, `followUpAt?`, `status: OPEN | FOLLOW_UP | RESOLVED`, `createdById`, timestamps.

### `fileAssets/{fileId}`
`organizationId`, `storagePath`, `filename`, `mimeType`, `sizeBytes`, `category`, `relatedEntityType`, `relatedEntityId`, `uploadedById`, `createdAt`. Do not store permanent public download URLs.

### `auditEvents/{eventId}`
Append-only: `organizationId`, `actorUserId`, `entityType`, `entityId`, `action`, `before` (small safe snapshot), `after` (small safe snapshot), `createdAt`. Never allow clients to update or delete audit documents. Avoid storing secrets or unnecessary personal data.

### `notifications/{notificationId}`
`organizationId`, `userId`, `type`, `title`, `body`, `targetUrl`, `readAt?`, `createdAt`.

### `dashboardSummaries/{summaryId}` and `monthlyBrandStats/{summaryId}`
Precomputed read models for agency-wide dashboard and per-brand monthly progress. Include `organizationId`, period/brand keys, counts and totals, `generatedAt`, and schema version. These are derived data and must be rebuildable from canonical collections.

## 4. Required query patterns and indexes

Create composite indexes in `firestore.indexes.json` for the exact queries used by screens. Expected patterns include:

- Brands: `status ASC, name ASC`.
- Content: `brandId ASC, workflowStatus ASC, targetPublishDate ASC`.
- Content by owner: `ownerId ASC, targetPublishDate ASC`.
- Tasks by assignee: `assigneeId ASC, status ASC, dueAt ASC`.
- Shoots calendar: `startsAt ASC, status ASC` (and brand filter when needed).
- Approvals queue: `status ASC, submittedAt ASC`; optionally `brandId ASC, status ASC, submittedAt ASC`.
- Publications calendar: `status ASC, scheduledAt ASC`; brand-filtered variant as required.
- Invoices: `status ASC, dueAt ASC`; `brandId ASC, billingPeriodStart DESC`.
- Expenses: `incurredAt DESC, category ASC` or brand-filtered equivalent.
- Communications: `status ASC, followUpAt ASC`.
- Audit history: `entityType ASC, entityId ASC, createdAt DESC`.

Firestore may prompt for a missing composite index when a query is first run. Add the generated definition to source control and deploy it. Keep list queries paginated and respect Firestore query limitations (including `in`/array membership constraints and document size limits); split large filter sets into multiple queries and merge results in trusted code when needed.

## 5. Data integrity and consistency rules

- A document's `organizationId` and path must match; trusted code verifies all referenced IDs are inside the same organization.
- Payment currency must match invoice currency unless a documented exchange-rate workflow exists.
- Payment allocations cannot exceed outstanding balance unless overpayment handling is explicitly supported.
- Invoice totals are calculated by trusted code from line items and tax; never trust client totals.
- Payment creation, invoice `paidPaise`/`outstandingPaise` updates, status changes and audit event creation must be one Firestore transaction where possible.
- A published record must have `publishedAt`; a scheduled record must have `scheduledAt`.
- A completed task must have `completedAt`.
- Approval decisions must include actor and decision timestamp; clients cannot directly patch approval status.
- Audit events are append-only.
- Archive brands rather than deleting them; preserve invoices, publications, approvals and audit history.
- Derived dashboard counters may be eventually consistent; show a last-updated timestamp and provide reconciliation jobs.
- Avoid high-contention global counters. Use sharded counters or scheduled aggregation if write volume eventually requires them; initial 10-brand usage should favor simple summaries.
