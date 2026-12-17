# Implementation Plan

## TCU Agency OS

## Delivery approach

Build a reliable operational core first. Avoid starting with complex
charts or social integrations before data, permissions, and workflows
are stable.

## Phase 0 --- Discovery and setup

Deliverables: - Confirm user list and role matrix. - Confirm package and
deliverable counting rules. - Confirm invoice/tax requirements. -
Confirm storage location and retention expectations. - Create
repository, environments, linting, formatting, CI. - Configure Firebase Authentication, Firestore, Storage, Security Rules, indexes and Emulator Suite.

Exit criteria: - Product decisions in `DECISIONS.md` resolved or
explicitly deferred. - Development and staging environments operational.

## Phase 1 --- Foundation

Build: - Organization settings. - Authentication and invitation flow. -
User membership and roles. - Firestore document schemas, Zod validators, query indexes and versioned migration scripts. - Audit
event service. - Shared layout, navigation, forms, tables, filters. -
Seed data for BR01--BR10.

Exit criteria: - Only invited users can sign in. - Role checks are
tested on server routes. - Brand placeholders can be edited safely.

## Phase 2 --- Brand and content operations

Build: - Brand directory and profile. - Content CRUD and content
detail. - Content list, board, calendar. - Monthly deliverable plans and
progress. - Brand-level activity and filtering.

Exit criteria: - User can plan monthly content for each brand. - Brand
and content relations are consistent. - Progress calculation follows
documented rules.

## Phase 3 --- Production and approvals

Build: - Shoot calendar and shoot detail. - Crew assignment. -
Production tasks and team views. - Editing queue. - Internal review and
client approval records. - Feedback and revision history.

Exit criteria: - A deliverable can move through shoot/edit/review
without losing history. - Approval actions are auditable. - Task
assignment and overdue views work.

## Phase 4 --- Publishing and reporting

Build: - Publishing calendar and tracker. - Mark-published workflow. -
Post URLs and performance metrics. - Dashboard operational KPIs. - CSV
export.

Exit criteria: - Scheduled and published records are distinct. - Metrics
can be recorded and filtered. - Dashboard values match underlying
records.

## Phase 5 --- Finance

Build: - Invoice drafts and issue workflow. - Invoice lines and
totals. - Partial payment records. - Outstanding and overdue
calculations. - Expense tracking and receipts. - Finance dashboard and
exports.

Exit criteria: - Partial payments calculate accurately. - Finance
permissions are verified. - Financial events are audited. - No
float-based monetary arithmetic.

## Phase 6 --- Pilot and hardening

-   Import real brand data.
-   Train a small internal pilot group.
-   Run a complete monthly cycle for 1--2 brands.
-   Fix workflow friction.
-   Test backup/restore.
-   Validate security, permissions, and exports.
-   Roll out to all 10 brands.

## Phase 7 --- Enhancements

Potential backlog: - Email/WhatsApp notifications. - Recurring monthly
plan generation. - Cloud drive integrations. - Client portal. - Social
publishing integrations. - AI-assisted content and reports. - Advanced
profitability and capacity planning.

## Suggested MVP priority order

P0: 1. Auth/RBAC 2. Brands 3. Content 4. Tasks 5. Shoots 6. Approvals 7.
Publishing 8. Monthly deliverables 9. Invoices/payments 10. Expenses 11.
Dashboard 12. Audit log

P1: - Notifications - Advanced analytics - Bulk actions - Saved views -
File storage integration - Crew conflict warnings

## Definition of done

A feature is complete when: - Requirements and permissions are
implemented. - Loading, empty, error, and success states exist. - Input
validation and business rules are enforced server-side. -
Unit/integration tests cover core behavior. - E2E tests cover critical
user paths. - Audit events are written where required. - Documentation
and API contracts are updated. - Feature is deployed to staging and
reviewed.


## Firebase-specific engineering gates

- Configure Firebase projects for dev/staging/prod and Emulator Suite locally.
- Implement Firestore document schemas and Zod validators before feature screens.
- Write deny-by-default Firestore and Storage Rules, then test them with `@firebase/rules-unit-testing`.
- Define and commit composite indexes for every list/calendar/queue query.
- Implement trusted Admin SDK service functions for finance, approvals, roles and audit events.
- Build reconciliation jobs for invoice balances and dashboard summaries.
