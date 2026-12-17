# Technical Architecture

## TCU Agency OS

## 1. Architecture overview

Start with a modular monolith. A single Next.js application and
PostgreSQL database are sufficient for the initial 10-brand workload.
Keep business logic in feature/service modules so background jobs or
separate services can be extracted later without rewriting the domain.

``` text
Browser
  |
  v
Next.js App Router
  |-- Server Components / route handlers / server actions
  |-- UI components and feature modules
  |-- Auth and authorization middleware
  |
  v
Domain services
  |-- Brands
  |-- Content & production
  |-- Approvals & publishing
  |-- Tasks & communications
  |-- Finance
  |-- Reporting
  |
  +------> PostgreSQL (Prisma)
  |
  +------> Object storage (assets, receipts, exports)
  |
  +------> Background jobs (reminders, recurring plans, reports)
  |
  +------> Email / messaging provider (optional later)
```

## 2. Recommended technology choices

  -----------------------------------------------------------------------
  Layer                   Recommendation          Rationale
  ----------------------- ----------------------- -----------------------
  Web framework           Next.js App Router      Full-stack TypeScript
                                                  and server rendering

  Language                TypeScript              Shared types and safer
                                                  refactoring

  UI                      Tailwind CSS +          Fast consistent
                          accessible primitives   interface

  Database                PostgreSQL              Relational data and
                                                  reporting

  ORM                     Prisma                  Typed schema and
                                                  migrations

  Validation              Zod                     Shared request and form
                                                  validation

  Authentication          Auth.js or managed      Secure session and
                          provider                identity lifecycle

  File storage            S3-compatible object    Private media and
                          storage                 document storage

  Background jobs         Managed queue /         Reminders and recurring
                          scheduled functions     operations

  Monitoring              Error tracking +        Production diagnostics
                          structured logs         

  Testing                 Vitest, Playwright      Unit, integration, and
                                                  end-to-end coverage
  -----------------------------------------------------------------------

## 3. Architectural principles

1.  Server-side authorization is mandatory; hiding UI controls is not
    security.
2.  Business rules live in domain services, not duplicated across
    components.
3.  Validate all external input at API boundaries.
4.  Use database transactions for multi-record finance and workflow
    changes.
5.  Keep financial amounts in integer paise or exact decimal types.
6.  Store UTC timestamps; display in the organization timezone.
7.  Use soft archival for brands and operational records with historical
    value.
8.  Record audit events for approvals, finance, permissions, and
    critical status changes.
9.  Store files in private object storage; persist metadata and storage
    keys in the database.
10. Prefer explicit state transitions over arbitrary status strings.

## 4. Module boundaries

-   Identity & Organization: users, memberships, roles, settings.
-   Brand Management: brand profiles, contacts, packages.
-   Content: briefs, formats, platforms, campaigns, deliverables.
-   Production: shoots, crew assignments, production tasks, asset
    handoffs.
-   Review: internal review, client approval record, revisions.
-   Publishing: scheduled publications, published URLs, performance
    metrics.
-   Work Management: tasks, assignments, workload.
-   Communications: client interaction logs and follow-ups.
-   Finance: invoices, invoice lines, payments, expenses, receipts.
-   Reporting: dashboard aggregations and exports.
-   Audit: immutable event records for sensitive changes.

## 5. Data flow example: content to publication

1.  Account Manager creates content item for a brand.
2.  Content Strategist adds brief, platform, and target date.
3.  Manager creates or links a shoot.
4.  Crew completes shoot and attaches raw footage location.
5.  Editor receives task and attaches draft.
6.  Internal reviewer approves or requests revision.
7.  Client approval is recorded as a separate review step where
    required.
8.  Publisher creates a publication record and scheduled date.
9.  Publisher records actual publish date and post URL.
10. Metrics are added after publication.
11. Monthly deliverable aggregation updates according to the counting
    policy.

## 6. Data access pattern

-   Use server-only Prisma access.
-   Each query must include organization scope.
-   Brand scoping is applied in service functions and permission checks.
-   Avoid exposing raw ORM objects to the client; return DTOs.
-   Paginate all potentially large list endpoints.
-   Use transactions for invoice payment allocation and approval
    transitions.

## 7. File handling

File categories: - Brand logos and reference assets. - Brief
attachments. - Raw footage links (usually external due to size). - Draft
exports. - Final exports. - Invoice PDFs and receipts. - Meeting notes
and reports.

Recommended approach: - Store metadata: filename, MIME type, byte size,
uploadedBy, createdAt, category, related entity. - Store object key, not
public permanent URL. - Generate short-lived signed URLs for private
access. - Restrict upload size and allowed MIME types. - Do not proxy
very large video files through Next.js server routes. - Add retention
policy and storage lifecycle rules.

## 8. Background jobs

MVP may use scheduled functions for: - Daily overdue task and follow-up
digest. - Upcoming shoot reminders. - Pending approval reminders. -
Invoice due/overdue reminders. - Monthly deliverable period creation. -
Monthly reporting snapshots.

Jobs must be idempotent, retry-safe, and observable. Do not send
duplicate notifications on retries.

## 9. Reporting strategy

Start with SQL-backed aggregates and indexed queries. Add materialized
views or cached snapshots only after observing slow queries. Define all
metric semantics centrally; do not compute the same KPI differently in
different screens.

## 10. Scalability path

Initial: one application, one PostgreSQL database, object storage,
scheduled jobs.

Later, if required: - Extract media processing or notification worker. -
Add a dedicated queue. - Add reporting snapshots. - Add client portal
with strict brand-level authorization. - Add organization-level tenancy
only if external organizations become customers.

## 11. Suggested code organization

``` text
src/
  app/
  components/
  features/
    brands/
    content/
    production/
    approvals/
    publishing/
    tasks/
    finance/
    communications/
    reports/
  server/
    auth/
    db/
    services/
    repositories/
    permissions/
    jobs/
  lib/
    validation/
    formatting/
    dates/
  types/
prisma/
tests/
```
