# Product Requirements Document (PRD)

## TCU Agency OS

-   Product: TCU Agency OS
-   Organization: The Creative Unit
-   Document status: Initial specification
-   Version: 1.0
-   Primary users: Internal TCU team
-   Initial operating scale: 10 brands

## 1. Executive summary

TCU Agency OS is an internal agency operations platform that centralizes
the complete lifecycle of client-brand work. It provides visibility into
what each brand has been promised, what content is planned, what is
being produced, what is awaiting review, what has been published, who
owns each task, and what money is due or spent.

The product must make the operational status of every brand and
deliverable visible without asking team members for manual updates.

## 2. Problem statement

Agency work is distributed across chat conversations, spreadsheets,
calendars, shared drives, and individual memory. This creates several
operational risks:

-   No reliable single view of all 10 brands.
-   Deliverables can be missed or duplicated.
-   Shoot schedules and production ownership are difficult to
    coordinate.
-   Drafts, revisions, and approval status are not consistently
    traceable.
-   Published work and performance metrics are not always connected to
    the original plan.
-   Monthly package commitments are hard to reconcile against delivered
    work.
-   Invoices, partial payments, overdue balances, and operating expenses
    are fragmented.
-   Managers cannot easily identify overloaded team members or blocked
    work.

## 3. Product vision

Create one dependable operating system for TCU: every brand,
deliverable, production task, approval, publication, payment, expense,
and client interaction has a structured record, a clear owner, and an
auditable status.

## 4. Goals and success measures

### Product goals

1.  Provide a consolidated agency dashboard across all active brands.
2.  Make brand-level work traceable from brief to publication.
3.  Make ownership, deadlines, blockers, and approvals explicit.
4.  Track monthly contracted deliverables against actual delivery.
5.  Track client billing and collections separately from internal
    expenses.
6.  Reduce manual status-chasing and end-of-month reconciliation.

### Success metrics

Baseline values should be measured during the first month after launch.

  -----------------------------------------------------------------------
  Metric                  Definition              Initial target
  ----------------------- ----------------------- -----------------------
  Deliverable             Deliverables with       ≥95%
  traceability            brand, owner, status,   
                          and due/publish date    

  On-time completion      Deliverables completed  Establish baseline;
                          by committed deadline   improve monthly

  Approval visibility     Pending approvals with  100%
                          a recorded submission   
                          date and owner          

  Monthly reconciliation  Brands with             100%
                          target-vs-delivered     
                          summary                 

  Finance completeness    Invoices and expenses   ≥95%
                          with amount, date,      
                          category, and status    

  Task ownership          Open tasks with an      ≥95%
                          assignee and due date   

  Status freshness        Active records updated  ≥90%
                          within the agreed       
                          operating cadence       
  -----------------------------------------------------------------------

Targets are operational goals, not guarantees.

## 5. Users and roles

-   **Owner / Director:** business-wide visibility, financial overview,
    team and client portfolio oversight.
-   **Operations / Account Manager:** brand records, packages, monthly
    plans, client communication, task coordination.
-   **Content Strategist:** briefs, content calendars, captions,
    creative requirements.
-   **Photographer / Videographer:** shoot schedules, shot lists, raw
    footage handoff.
-   **Editor / Designer:** assigned production queue, draft uploads,
    revision tracking.
-   **Publisher / Social Media Manager:** scheduling, publishing
    records, post URLs, insights.
-   **Finance:** invoices, receipts, collections, expenses, financial
    reporting.
-   **Admin:** user access, configuration, audit and system
    administration.

One person may hold multiple roles. Permissions must be assigned
explicitly rather than inferred from job title alone.

## 6. Scope

### MVP --- required

1.  Authentication and internal user management.
2.  Brand directory for 10 placeholder brands, editable later.
3.  Brand profile with contact details, package, fee, renewal date,
    account owner, links, and status.
4.  Content production tracker with type, platform, brief, references,
    priority, owner, shoot/edit/publish dates, and file links.
5.  Shoot management with date/time, location, shoot type, crew, props,
    status, and raw footage link.
6.  Editing and approval workflow with draft links, reviewer, feedback,
    revision count, and approval status.
7.  Publishing tracker with schedule, actual publish date, publisher,
    post URL, and performance metrics.
8.  Monthly deliverable commitments and delivered counts by type.
9.  Team directory and task assignment with owner, due date, priority,
    status, and workload views.
10. Client communications log with channel, summary, pending party,
    follow-up date, and resolution status.
11. Client invoices, payments/collections, balances, and overdue state.
12. Internal expenses with category, payee, amount, date, payment
    status, and receipt.
13. Dashboard with cross-brand operational and financial summaries.
14. Search, filters, sorting, pagination, and CSV export for core
    tables.
15. Audit trail for critical record changes.

### Later releases

-   Client portal with tightly scoped brand access.
-   Social platform publishing integrations.
-   Automated reminders and recurring monthly plan generation.
-   Cloud-drive integrations and direct media previews.
-   Approval notifications via email/WhatsApp.
-   Advanced profitability and campaign reporting.
-   AI-assisted brief generation, caption drafts, and reporting
    summaries.
-   Multi-organization SaaS support, if TCU later productizes the
    platform.

### Explicit non-goals

-   General ledger, statutory accounting, GST returns, payroll, or tax
    advice.
-   Automated payment collection or banking integrations in MVP.
-   Replacing professional video editing or design software.
-   Guaranteeing social media reach or performance.
-   External client access in MVP.

## 7. Core functional requirements

Priority: P0 = launch blocker, P1 = important, P2 = later.

### 7.1 Organization and users

-   FR-001 (P0): Users can sign in securely.
-   FR-002 (P0): Admin can invite, deactivate, and assign roles to
    users.
-   FR-003 (P0): Organization settings include name, timezone, currency,
    and fiscal preferences.
-   FR-004 (P0): Every business record is scoped to the TCU
    organization.
-   FR-005 (P1): Users can set profile details and notification
    preferences.

### 7.2 Brand management

-   FR-010 (P0): System seeds 10 editable placeholders with IDs
    BR01--BR10.
-   FR-011 (P0): Authorized users can create, edit, pause, archive, and
    view brands.
-   FR-012 (P0): A brand profile displays package, monthly fee,
    contacts, account manager, links, and operational activity.
-   FR-013 (P0): Brand ID is stable and unique; display name can change.
-   FR-014 (P1): Brand profile includes a chronological activity feed.

### 7.3 Content planning and production

-   FR-020 (P0): Create a content item linked to one brand.
-   FR-021 (P0): Content type supports Reel, Carousel, Story, Static
    Post, and Other.
-   FR-022 (P0): Platform supports Instagram, Facebook, YouTube,
    LinkedIn, and Other; multiple platforms may be selected.
-   FR-023 (P0): Content item stores brief, reference URL, caption, CTA,
    priority, owner, planned date, and status.
-   FR-024 (P0): Content item can be linked to a shoot, production task,
    approval, and publication record.
-   FR-025 (P0): Content pipeline supports filtering by brand, type,
    owner, status, priority, and date.
-   FR-026 (P1): Bulk update of owner, status, and dates with permission
    checks.
-   FR-027 (P1): Attachments support draft, raw, and final asset links.

### 7.4 Shoot management

-   FR-030 (P0): Create a shoot linked to one or more content items and
    one brand.
-   FR-031 (P0): Store shoot date/time, location, type, crew, shot list,
    props, notes, and raw footage link.
-   FR-032 (P0): Shoot status supports Planned, Scheduled, Completed,
    Rescheduled, and Cancelled.
-   FR-033 (P1): Calendar view shows shoots by day/week/month.
-   FR-034 (P1): Detect obvious crew scheduling conflicts and warn
    users.

### 7.5 Editing and approvals

-   FR-040 (P0): Track editor, draft link, start date, due date, review
    status, and revision count.
-   FR-041 (P0): Support internal review and client approval as distinct
    review types.
-   FR-042 (P0): Record reviewer, feedback, submitted date, approval
    date, and final link.
-   FR-043 (P0): Revision Required returns work to the production queue
    without losing previous feedback.
-   FR-044 (P0): Approval decisions and feedback are timestamped and
    attributable.
-   FR-045 (P1): Notify relevant owner when an approval is requested or
    revision is assigned.

### 7.6 Publishing and analytics

-   FR-050 (P0): Create a publication record linked to content and
    brand.
-   FR-051 (P0): Store platform, scheduled date, actual publish date,
    publisher, post URL, and status.
-   FR-052 (P0): Record reach, views, likes, comments, shares, saves,
    and story frame count where applicable.
-   FR-053 (P0): Separate scheduled from actually published work.
-   FR-054 (P1): Display content performance by brand, platform, and
    date range.
-   FR-055 (P1): Allow CSV export of publication history and metrics.

### 7.7 Monthly deliverables

-   FR-060 (P0): Define monthly targets per brand and content type.
-   FR-061 (P0): Calculate delivered totals from qualifying
    content/publication records using a documented counting rule.
-   FR-062 (P0): Show target, delivered, remaining, and completion
    percentage.
-   FR-063 (P1): Warn when planned work is unlikely to meet the monthly
    commitment.
-   FR-064 (P1): Support custom billing periods and package changes with
    effective dates.

### 7.8 Team and tasks

-   FR-070 (P0): Maintain team member directory with roles and active
    state.
-   FR-071 (P0): Create tasks linked to brand and optionally
    content/shoot/approval.
-   FR-072 (P0): Tasks have assignee, creator, due date, priority,
    status, and notes.
-   FR-073 (P0): Provide My Tasks, Team Workload, Overdue, and
    Unassigned views.
-   FR-074 (P1): Warn about workload concentration and due-date
    conflicts.

### 7.9 Client communication

-   FR-080 (P0): Log calls, meetings, WhatsApp, email, and other
    communications.
-   FR-081 (P0): Record contact person, date, summary, pending party,
    follow-up date, status, and linked brand.
-   FR-082 (P1): Show overdue follow-ups on the dashboard.
-   FR-083 (P1): Link meeting notes or supporting documents.

### 7.10 Finance

-   FR-090 (P0): Create client invoices with invoice number, brand,
    billing period, issue date, due date, line items, tax fields if
    applicable, and total.
-   FR-091 (P0): Record one or more payments against an invoice.
-   FR-092 (P0): Calculate amount paid, outstanding balance, and payment
    status.
-   FR-093 (P0): Support Pending, Partially Paid, Paid, Overdue, and
    Cancelled invoice states.
-   FR-094 (P0): Record internal expenses separately from client
    invoices.
-   FR-095 (P0): Expenses include category, payee, date, amount, payment
    method, paid-by user, receipt, and status.
-   FR-096 (P0): Dashboard separates invoiced revenue, collected
    revenue, outstanding receivables, and expenses.
-   FR-097 (P1): Filter finance reports by date, brand, category, and
    status.
-   FR-098 (P1): CSV export for finance records.
-   FR-099 (P0): Store monetary values without floating-point precision
    errors and always store currency.

### 7.11 Dashboard and search

-   FR-100 (P0): Dashboard displays active brands, content by status,
    pending approvals, upcoming shoots, overdue tasks, upcoming posts,
    outstanding invoices, and recent expenses.
-   FR-101 (P0): Dashboard filters by date range and brand.
-   FR-102 (P0): Global search finds brands, content, tasks, shoots,
    invoices, and communications subject to permissions.
-   FR-103 (P1): Save common filters/views per user.

## 8. Business rules

1.  Every brand has a stable unique ID.
2.  A content item must belong to exactly one brand.
3.  A content item may have multiple platform publication records.
4.  A publication record must refer to one content item and one
    platform.
5.  An approval record must identify the content under review and review
    type.
6.  Client approval is not equivalent to internal review; both must be
    recorded separately when the workflow requires both.
7.  A deliverable counts as delivered only according to the configured
    counting rule. Recommended default: count once when the relevant
    publication is marked Published; allow approved exceptions for
    deliverables not intended for public posting.
8.  A payment is a separate record; never overwrite invoice total to
    represent a payment.
9.  Outstanding balance = invoice total − successful payments − credit
    notes/refunds as applicable.
10. Expenses must never be represented as negative client invoices.
11. Archived brands remain available in historical reports.
12. All date/time display uses organization timezone; store timestamps
    consistently in UTC.
13. Changes to financial records and approval decisions must be
    auditable.

## 9. Non-functional requirements

-   Performance: common dashboard and list queries should generally
    render within 2 seconds under expected initial load; use pagination
    and indexes.
-   Reliability: database backups and restore procedures must be
    established before production launch.
-   Security: server-side authorization on every protected read/write;
    secure sessions; secrets outside source control.
-   Privacy: internal-only by default; no public file links for private
    media or finance records.
-   Accessibility: keyboard navigation, visible focus, semantic
    controls, sufficient contrast, and accessible labels.
-   Responsive: usable on desktop and tablet; core task/status updates
    should work on mobile browsers.
-   Maintainability: typed contracts, schema migrations, automated
    tests, structured logs, and documented deployment.
-   Auditability: critical actions retain actor, timestamp, entity, and
    change summary.
-   Data export: authorized users can export operational and finance
    data.

## 10. MVP acceptance criteria

The MVP is ready for operational pilot when:

-   All 10 placeholder brands exist and can be renamed without changing
    IDs.
-   A user can create a content item and follow it through shoot,
    editing, internal review, client approval, and publication.
-   A user can create a monthly target and see delivered/remaining
    counts.
-   A manager can see all active tasks and filter by assignee and brand.
-   An invoice can receive multiple partial payments and display the
    correct balance.
-   Expenses can be entered and reported separately.
-   Unauthorized users cannot access restricted finance or admin
    functions.
-   Critical changes are recorded in an audit log.
-   Core flows pass automated and manual QA.
-   A backup and restore test has been completed.

## 11. Risks and mitigations

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  Scope expands into full Delayed launch          Keep accounting/payroll
  ERP                                             out of MVP

  Team avoids updating    Stale dashboard         Minimize fields, define
  records                                         owners, make workflows
                                                  fast

  Confusing deliverable   Incorrect client        Document and test
  counts                  reporting               counting rules

  Media storage costs     Cost increase           Store assets
  grow                                            externally; retain
                                                  links and metadata

  Permissions are too     Data exposure           Default deny; test
  broad                                           access matrix

  Manual publishing       Incomplete reporting    Make metric fields
  metrics                                         optional and define
                                                  source
  -----------------------------------------------------------------------

## 12. Open questions

-   Which team members need access on day one, and what roles should
    they have?
-   Are monthly packages fixed per brand or customized each month?
-   Should a Reel published on Instagram and Facebook count as one
    deliverable or two?
-   Is GST calculation/invoice formatting required in MVP, or should the
    app only track invoice amounts and files?
-   Where are source videos, final exports, and invoices currently
    stored?
-   Should TCU use email, WhatsApp, or in-app notifications first?


## Technical baseline

The MVP implementation uses Next.js App Router, React, TypeScript and Tailwind CSS, with Firebase Authentication, Cloud Firestore (NoSQL), Firebase Cloud Storage and Cloud Functions. Use the Firebase Emulator Suite for local development and automated tests. Firestore document shapes and query/index requirements are specified in `DATABASE_SCHEMA.md`; security boundaries are specified in `AUTH_RBAC.md`. The system must not assume SQL joins, foreign keys or relational transactions.
