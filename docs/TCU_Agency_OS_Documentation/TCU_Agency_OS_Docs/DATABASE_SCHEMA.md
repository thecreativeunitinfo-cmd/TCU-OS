# Database Schema

## TCU Agency OS

This is a logical schema proposal. Final Prisma syntax should be
generated and validated against the chosen authentication provider and
deployment environment.

## 1. Conventions

-   Primary keys: UUID.
-   Organization scope: every business entity includes `organizationId`.
-   Stable brand code: `brandCode`, e.g. BR01.
-   Timestamps: `createdAt`, `updatedAt`; use UTC.
-   Archival: `archivedAt` nullable where historical records must be
    retained.
-   Money: integer paise (`amountPaise`) with ISO currency code, default
    INR.
-   Dates: use date-only columns for calendar dates; timestamps for
    exact events.
-   Statuses: enums or validated state values, not arbitrary free text.
-   Relations: use foreign keys and explicit deletion policies.

## 2. Core entities

### Organization

-   id
-   name
-   timezone (default `Asia/Kolkata`)
-   defaultCurrency (default `INR`)
-   createdAt
-   updatedAt

### User

-   id
-   name
-   email (unique)
-   avatarUrl
-   authProviderId
-   isActive
-   createdAt
-   updatedAt

### Membership

-   id
-   organizationId
-   userId
-   role
-   createdAt
-   unique(organizationId, userId)

### Brand

-   id
-   organizationId
-   brandCode (unique within organization)
-   name
-   legalName (optional)
-   logoFileId (optional)
-   status: ONBOARDING, ACTIVE, PAUSED, ARCHIVED
-   packageName
-   monthlyFeePaise
-   currency
-   billingDay (optional)
-   startDate
-   renewalDate
-   accountManagerId
-   notes
-   createdAt, updatedAt, archivedAt

### BrandContact

-   id
-   brandId
-   name
-   designation
-   email
-   phone
-   isPrimary
-   notes

### Package / BrandPackage (recommended when packages change)

-   Package: id, organizationId, name, description, defaultFeePaise,
    currency, active
-   BrandPackage: id, brandId, packageId, effectiveFrom, effectiveTo,
    feePaise, currency, deliverableRulesJson

### ContentItem

-   id
-   organizationId
-   brandId
-   contentCode
-   title
-   contentType: REEL, CAROUSEL, STORY, STATIC_POST, OTHER
-   brief
-   referenceUrl
-   caption
-   cta
-   priority: LOW, MEDIUM, HIGH, URGENT
-   workflowStatus: BACKLOG, PLANNED, IN_PRODUCTION, IN_REVIEW,
    APPROVED, READY_TO_PUBLISH, PUBLISHED, CANCELLED
-   plannedDate
-   targetPublishDate
-   ownerId
-   campaignName (optional)
-   createdAt, updatedAt, archivedAt
-   unique(organizationId, contentCode)

### ContentPlatform

-   id
-   contentItemId
-   platform: INSTAGRAM, FACEBOOK, YOUTUBE, LINKEDIN, OTHER
-   accountLabel (optional)
-   unique(contentItemId, platform, accountLabel)

### Shoot

-   id
-   organizationId
-   brandId
-   title
-   shootType
-   startsAt
-   endsAt
-   timezone
-   location
-   status: PLANNED, SCHEDULED, COMPLETED, RESCHEDULED, CANCELLED
-   shotList
-   props
-   rawFootageUrl or storageKey
-   notes
-   createdById
-   createdAt, updatedAt

### ShootContent

-   shootId
-   contentItemId
-   composite primary key

### ShootCrew

-   id
-   shootId
-   userId
-   responsibility
-   unique(shootId, userId, responsibility)

### ProductionTask

-   id
-   organizationId
-   brandId (nullable for internal tasks)
-   contentItemId (nullable)
-   shootId (nullable)
-   title
-   description
-   taskType
-   assigneeId
-   createdById
-   status: NOT_STARTED, IN_PROGRESS, BLOCKED, REVIEW, COMPLETED,
    CANCELLED
-   priority
-   startDate
-   dueAt
-   completedAt
-   estimatedMinutes (optional)
-   createdAt, updatedAt

### Approval

-   id
-   organizationId
-   brandId
-   contentItemId
-   reviewType: INTERNAL, CLIENT
-   reviewerId (nullable if external client feedback is manually logged)
-   status: PENDING, APPROVED, REVISION_REQUIRED, REJECTED
-   submittedAt
-   decidedAt
-   revisionNumber
-   draftUrl / draftFileId
-   finalUrl / finalFileId
-   createdAt, updatedAt

### ApprovalFeedback

-   id
-   approvalId
-   authorId
-   body
-   createdAt

### Publication

-   id
-   organizationId
-   brandId
-   contentItemId
-   platform
-   scheduledAt
-   publishedAt
-   publishedById
-   status: DRAFT, SCHEDULED, PUBLISHED, MISSED, CANCELLED
-   postUrl
-   createdAt, updatedAt

### PublicationMetric

-   id
-   publicationId
-   capturedAt
-   reach
-   views
-   likes
-   comments
-   shares
-   saves
-   storyFrames
-   source (MANUAL, IMPORT, API)
-   notes

### DeliverablePlan

-   id
-   organizationId
-   brandId
-   periodStart
-   periodEnd
-   status: DRAFT, ACTIVE, CLOSED
-   createdAt, updatedAt
-   unique(brandId, periodStart, periodEnd)

### DeliverableTarget

-   id
-   planId
-   contentType
-   targetCount
-   countingRule
-   unique(planId, contentType)

### TeamMemberProfile

-   id
-   organizationId
-   userId
-   jobTitle
-   employmentType
-   phone
-   isActive

### ClientCommunication

-   id
-   organizationId
-   brandId
-   contactId (nullable)
-   occurredAt
-   channel: WHATSAPP, EMAIL, CALL, MEETING, OTHER
-   summary
-   pendingFrom: TCU, CLIENT, VENDOR, NONE
-   followUpAt
-   status: OPEN, FOLLOW_UP, RESOLVED
-   createdById
-   createdAt, updatedAt

### Invoice

-   id
-   organizationId
-   brandId
-   invoiceNumber
-   billingPeriodStart
-   billingPeriodEnd
-   issuedAt
-   dueAt
-   currency
-   subtotalPaise
-   taxPaise
-   totalPaise
-   status: DRAFT, ISSUED, PARTIALLY_PAID, PAID, OVERDUE, CANCELLED
-   invoiceFileId
-   notes
-   createdAt, updatedAt
-   unique(organizationId, invoiceNumber)

### InvoiceLine

-   id
-   invoiceId
-   description
-   quantity (decimal)
-   unitAmountPaise
-   lineTotalPaise
-   linkedDeliverablePlanId (optional)

### Payment

-   id
-   organizationId
-   invoiceId
-   amountPaise
-   currency
-   paidAt
-   method: UPI, BANK_TRANSFER, CASH, CARD, OTHER
-   transactionReference
-   proofFileId
-   status: SUCCESS, PENDING, FAILED, REFUNDED
-   recordedById
-   notes
-   createdAt

### Expense

-   id
-   organizationId
-   expenseCode
-   category: SALARIES, FREELANCERS, PRODUCTION, EQUIPMENT, SOFTWARE,
    TRAVEL, OFFICE, MARKETING, OTHER
-   vendorOrPayee
-   description
-   incurredAt
-   amountPaise
-   currency
-   paymentMethod
-   status: PLANNED, PENDING, PAID, CANCELLED
-   paidById
-   receiptFileId
-   brandId (nullable; use for attributable brand costs)
-   notes
-   createdAt, updatedAt

### FileAsset

-   id
-   organizationId
-   storageProvider
-   storageKey
-   filename
-   mimeType
-   sizeBytes
-   category
-   uploadedById
-   createdAt

### AuditEvent

-   id
-   organizationId
-   actorUserId
-   entityType
-   entityId
-   action
-   beforeJson
-   afterJson
-   ipHash (optional, subject to privacy policy)
-   createdAt

### Notification

-   id
-   organizationId
-   userId
-   type
-   title
-   body
-   targetUrl
-   readAt
-   createdAt

## 3. Relationship summary

-   Organization 1---N Membership, Brand, ContentItem, Task, Invoice,
    Expense.
-   Brand 1---N BrandContact, ContentItem, Shoot, DeliverablePlan,
    Invoice, Expense, Communication.
-   ContentItem 1---N ContentPlatform, Approval, Publication,
    ProductionTask.
-   ContentItem N---N Shoot through ShootContent.
-   Shoot N---N User through ShootCrew.
-   Publication 1---N PublicationMetric.
-   Invoice 1---N InvoiceLine and Payment.
-   User 1---N tasks assigned, approvals reviewed, communications
    created, expenses paid, audit events.

## 4. Required indexes

-   Brand: `(organizationId, status)`, unique
    `(organizationId, brandCode)`.
-   ContentItem: `(organizationId, brandId, workflowStatus)`,
    `(ownerId, targetPublishDate)`.
-   ProductionTask: `(organizationId, assigneeId, status, dueAt)`.
-   Shoot: `(organizationId, startsAt, status)`.
-   Approval: `(organizationId, status, submittedAt)`.
-   Publication: `(organizationId, scheduledAt, status)`,
    `(brandId, publishedAt)`.
-   Invoice: `(organizationId, status, dueAt)`,
    `(brandId, billingPeriodStart)`.
-   Expense: `(organizationId, incurredAt, category)`.
-   Communication: `(organizationId, followUpAt, status)`.
-   AuditEvent: `(organizationId, entityType, entityId, createdAt)`.

## 5. Data integrity rules

-   Payment currency must match invoice currency unless an explicit
    exchange-rate workflow is implemented.
-   Payment allocations cannot exceed outstanding balance unless
    overpayment handling is explicitly supported.
-   Invoice totals are calculated from line items and tax, not trusted
    from client input.
-   A published record must have `publishedAt`; a scheduled record must
    have `scheduledAt`.
-   A completed task must have `completedAt`.
-   Approval decisions must have reviewer/actor and decision timestamp.
-   Archived records must remain queryable for historical reporting.
-   Deleting a brand must not cascade-delete invoices, publications,
    approvals, or audit history.
