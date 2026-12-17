# Design Specification

## TCU Agency OS

## 1. Design direction

Create a calm, operational, high-density workspace for an agency team.
It should feel like a polished business tool, not a social media
dashboard or a generic admin template.

Design priorities: - At-a-glance clarity over decoration. - Fast
scanning of status, ownership, and deadlines. - Consistent brand context
across every module. - Dense tables where users manage many records. -
Strong detail pages for complex workflows. - Responsive behavior without
hiding critical actions.

## 2. Visual language

Suggested baseline: - Theme: light-first with optional dark mode. -
Background: soft neutral gray. - Surfaces: white cards/panels with
subtle borders. - Primary: deep indigo or charcoal-blue. - Accent:
restrained violet/blue. - Typography: Inter or Geist Sans. - Radius:
10--14px for cards and controls. - Shadows: minimal; rely on borders and
spacing. - Icons: consistent Lucide outline set. - Motion: subtle
120--180ms transitions; respect reduced-motion settings.

Avoid: - Excessive gradients and glassmorphism. - Using color alone to
communicate status. - Oversized dashboard cards that push useful
information below the fold. - Too many charts without an actionable
question.

## 3. Information architecture

Primary navigation:

1.  Overview
2.  Brands
3.  Content
4.  Production
    -   Shoots
    -   Editing Queue
    -   Approvals
5.  Publishing
6.  Tasks
7.  Finance
    -   Invoices & Payments
    -   Expenses
8.  Team
9.  Communications
10. Reports
11. Settings (admin only)

Global header: - Workspace switcher (single TCU workspace initially) -
Global search - Quick create - Notifications - User menu

Persistent context: - Brand filter available on relevant modules. - Date
range filter on calendar, dashboard, and reports. - Breadcrumbs on
detail pages.

## 4. Core screens

### 4.1 Overview dashboard

Purpose: answer "What needs attention today?" and "How is the agency
performing?"

Layout: - Header: Overview, current date, date range selector, brand
filter. - KPI strip: Active Brands, Content in Production, Pending
Approvals, Published This Month, Outstanding Receivables, Expenses This
Month. - Main column: - Content pipeline by status. - Upcoming shoots
and publishing schedule. - Overdue tasks and follow-ups. - Secondary
column: - Pending approvals. - Invoice collection summary. - Team
workload snapshot. - Recent activity feed.

KPI definitions must be clickable and open the corresponding filtered
list. Avoid decorative metrics with no drill-down.

### 4.2 Brand directory

-   Table columns: Brand, Brand ID, Account Manager, Package, Monthly
    Fee, Status, Renewal Date, Open Items.
-   Search by brand name or ID.
-   Filters: Active/Paused/Archived, account manager, package.
-   Quick action: Add Brand.
-   Clicking a row opens Brand Overview.

### 4.3 Brand overview

Header: - Brand logo/avatar, brand name, stable Brand ID, status, quick
actions. - Contact and package summary.

Tabs: - Overview - Content - Calendar - Production - Approvals -
Publishing & Performance - Finance - Communications - Files / Links

Overview widgets: - Monthly deliverables progress by type. - Upcoming
content and shoots. - Open tasks and approvals. - Latest publications. -
Billing status and outstanding balance (finance permission required).

### 4.4 Content workspace

Views: - Board by workflow status. - Table with sortable columns. -
Calendar by planned/publish date. - My Content (assigned to current
user).

Content table columns: - Content title / ID - Brand - Type -
Platform(s) - Owner - Shoot date - Editing status - Publish date -
Priority

Content detail page: - Summary and brief. - Brand and campaign
context. - Content format and platforms. - Creative brief, reference
links, caption, CTA. - Production checklist. - Linked shoot and tasks. -
Editing/review timeline. - Approval records and feedback. - Publication
records and performance. - Activity history and attachments.

### 4.5 Shoot calendar and detail

Calendar views: month, week, agenda. Shoot detail: - Date/time and
location. - Brand and linked content. - Shoot type and shot list. -
Photographer/videographer/crew. - Props and equipment checklist. - Raw
footage handoff. - Status and notes. - Conflict warning if assigned crew
overlap.

### 4.6 Editing queue

A board grouped by editing status: - Not Started - Editing - Internal
Review - Client Review - Revision Required - Approved

Cards show: - Content title, brand, format. - Editor. - Due date. -
Revision count. - Draft link indicator. - Priority.

Editors get a "My Queue" view. Managers get cross-brand queue and
overdue filters.

### 4.7 Approvals

Two distinct queues: - Internal Review - Client Approval

Table columns: - Content - Brand - Reviewer - Submitted date - Waiting
duration - Status - Revision count

Approval detail supports feedback, approve, request revision, and
reject. Actions require confirmation where they change workflow state.
Preserve previous feedback and decision history.

### 4.8 Publishing calendar

-   Calendar and list views.
-   Distinguish scheduled items from published items.
-   Platform label and brand color/avatar.
-   Quick links to post URL and insights.
-   Metrics entered after publication.
-   Avoid implying a post is published merely because a scheduled date
    has passed.

### 4.9 Tasks and team workload

Task views: - My Tasks - All Tasks - Board by status - Calendar by
deadline - Overdue - Unassigned

Team workload: - Team member - Open tasks - Overdue tasks - Due this
week - Workload indicator (based on task count/estimated effort if
captured)

Do not imply precise capacity unless estimates or working hours are
configured.

### 4.10 Finance

Finance overview: - Invoiced this period - Collected this period -
Outstanding receivables - Overdue invoices - Expenses this period - Net
operating view (collected cash less recorded expenses; not statutory
profit)

Invoices table: - Invoice number - Brand - Billing period - Issue date -
Due date - Total - Paid - Balance - Status

Invoice detail: - Line items - Tax fields (if enabled) - Payment
history - Attachments - Activity log

Expenses table: - Date - Category - Vendor/payee - Amount - Payment
status - Paid by - Receipt

Use INR formatting by default. Clearly label whether a metric is
invoiced, collected, or outstanding.

### 4.11 Communications

Table and timeline views: - Brand - Date - Contact person - Channel -
Summary - Pending from - Follow-up date - Status

Highlight follow-ups due today or overdue.

## 5. Design system

### Status semantics

Use both text and color: - Not started / Draft: neutral gray - In
progress / Editing: blue - Waiting / Pending approval: amber - Revision
required / Blocked: orange - Approved / Published / Paid / Completed:
green - Rejected / Overdue / Cancelled: red

Status colors must meet contrast requirements and remain understandable
without color.

### Priority semantics

-   Low: neutral
-   Medium: blue
-   High: orange
-   Urgent: red

### Components

-   AppShell, Sidebar, Topbar, Breadcrumbs
-   PageHeader with primary and secondary actions
-   KPI card with drill-down link
-   FilterBar with search, select filters, date range, clear all
-   DataTable with column visibility, sorting, pagination, row selection
-   StatusBadge and PriorityBadge
-   BrandAvatar / BrandSelector
-   ContentCard / TaskCard
-   Calendar and agenda list
-   ActivityTimeline
-   FileLink / AttachmentList
-   EmptyState with next action
-   ConfirmDialog
-   FormSection and FormField
-   CurrencyDisplay and DateTimeDisplay
-   PermissionGate (visual convenience only; server remains
    authoritative)

## 6. Interaction rules

-   Prefer inline status changes for low-risk operational fields.
-   Use dedicated forms for financial records and approval decisions.
-   Preserve unsaved form state when validation fails.
-   Warn before archiving records that have linked history.
-   Show loading, empty, error, and success states for every data view.
-   Use optimistic updates only when rollback behavior is reliable.
-   Every action must provide visible feedback.
-   Do not silently discard edits when a user navigates away.
-   Provide keyboard-accessible dialogs, menus, and tables.

## 7. Responsive behavior

Desktop: - Full sidebar and multi-column dashboard. - Dense tables with
configurable columns.

Tablet: - Collapsible sidebar. - Tables may horizontally scroll or
switch to compact cards.

Mobile: - Navigation drawer. - Single-column details. - Primary status
and task actions remain accessible. - Complex finance editing may be
optimized for tablet/desktop but must remain readable on mobile.

## 8. Accessibility

Target WCAG 2.2 AA where practical: - Keyboard access to all interactive
elements. - Visible focus indicators. - Semantic heading hierarchy. -
Labels and descriptions for form controls. - Screen-reader announcements
for asynchronous status updates. - Sufficient contrast. - Reduced motion
support. - Do not rely on color alone.
