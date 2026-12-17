# TCU Agency OS --- Product Documentation

A developer-ready documentation pack for a multi-brand agency operations
platform for The Creative Unit (TCU).

## Product vision

TCU Agency OS is the internal operating system for managing client
brands, monthly deliverables, content production, shoots, editing,
approvals, publishing, team workload, client communication, invoices,
collections, and internal expenses.

The product should replace scattered spreadsheets, chat-based status
updates, and disconnected trackers with a single source of truth.

## Documentation index

  --------------------------------------------------------------------------------------
  Document                                           Purpose
  -------------------------------------------------- -----------------------------------
  [PRD.md](PRD.md)                                   Product goals, scope, users,
                                                     requirements, acceptance criteria

  [DESIGN.md](DESIGN.md)                             UX principles, information
                                                     architecture, screens, design
                                                     system

  [ARCHITECTURE.md](ARCHITECTURE.md)                 System architecture, modules,
                                                     stack, integrations, technical
                                                     decisions

  [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)           Data model, entities, fields,
                                                     relationships, indexes

  [API_SPEC.md](API_SPEC.md)                         API conventions, endpoint
                                                     contracts, validation, errors

  [AUTH_RBAC.md](AUTH_RBAC.md)                       Authentication, roles, permissions,
                                                     access boundaries

  [WORKFLOWS.md](WORKFLOWS.md)                       Operational workflows and state
                                                     transitions

  [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)   Delivery phases, milestones,
                                                     priorities

  [TESTING_QA.md](TESTING_QA.md)                     Test strategy, scenarios,
                                                     acceptance checklist

  [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md)         Security controls, privacy,
                                                     auditability, backups

  [DEPLOYMENT.md](DEPLOYMENT.md)                     Environments, deployment,
                                                     monitoring, release process

  [ANALYTICS_REPORTING.md](ANALYTICS_REPORTING.md)   Dashboards, metrics, reporting
                                                     definitions

  [DECISIONS.md](DECISIONS.md)                       Initial technical/product decisions
                                                     and open questions

  [.env.example](.env.example)                       Example environment variables (no
                                                     real secrets)

  `firestore.rules`, `storage.rules`, `firestore.indexes.json`,
  `firebase.json`                                    Firebase starter configuration
  --------------------------------------------------------------------------------------

## Baseline assumptions

-   Initial workspace: one TCU organization.
-   Initial client roster: 10 placeholder brands, `BR01` through `BR10`.
-   Access: internal TCU team only. No client portal in the MVP.
-   Finance: client revenue/invoices/collections and internal expenses
    are both in scope.
-   Currency: INR (₹) as the default display currency. Store money as
    integer paise or decimal with an explicit currency; do not use
    floating-point arithmetic.
-   Timezone: `Asia/Kolkata` by default, configurable at organization
    level.
-   The system is multi-brand within one organization. It is not a
    public multi-tenant SaaS product in the first release.

## Recommended stack

-   Frontend: Next.js App Router, React, TypeScript, Tailwind CSS.
-   UI primitives: accessible component library such as shadcn/ui with a
    consistent token layer.
-   Backend: Next.js route handlers/server actions initially; extract
    services only when scale or integration needs justify it.
-   Database: Firebase Cloud Firestore (NoSQL, Native mode).
-   Data access: Firebase Client SDK for permitted client reads; Firebase Admin SDK for trusted server operations. Firestore indexes and Security Rules are version-controlled.
-   Authentication: Firebase Authentication. Enforce authorization in Firestore Security Rules and trusted server services; Admin SDK bypasses rules.
-   File storage: Firebase Cloud Storage with restrictive Storage Rules for briefs, exports, receipts, and attachments.
-   Background jobs: managed queue or scheduled jobs for reminders,
    recurring deliverables, and report generation.
-   Deployment: managed Next.js hosting plus Firebase (Firestore, Auth, Storage and Functions).

These are recommendations, not irreversible requirements. See
`DECISIONS.md`.

## Suggested repository layout

``` text
tcu-agency-os/
├── app/
│   ├── (auth)/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── brands/
│   │   ├── content/
│   │   ├── shoots/
│   │   ├── approvals/
│   │   ├── publishing/
│   │   ├── tasks/
│   │   ├── finance/
│   │   ├── team/
│   │   └── communications/
│   └── api/
├── components/
│   ├── ui/
│   ├── layout/
│   ├── data-table/
│   └── domain/
├── features/
│   ├── brands/
│   ├── content/
│   ├── production/
│   ├── finance/
│   └── reporting/
├── lib/
│   ├── firebase/
│   ├── auth/
│   ├── db/
│   ├── permissions/
│   ├── validation/
│   └── utils/
├── firebase/
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── firebase.json
├── functions/
├── emails/
├── jobs/
├── tests/
└── docs/
```

## Firebase implementation notes

- Create separate Firebase projects for development, staging and production.
- Enable Firestore Native mode, Firebase Authentication and Cloud Storage.
- Add `firestore.rules`, `firestore.indexes.json`, `storage.rules` and `firebase.json` to source control.
- Use Firebase Emulator Suite for local development and automated tests.
- Keep Admin SDK credentials server-only; prefer Application Default Credentials in Google Cloud.
- Do not implement relational joins in the UI. Build explicit queries and denormalized read models for dashboard screens.

## How to use this pack

1.  Review `PRD.md` and confirm MVP scope.
2.  Resolve the open decisions in `DECISIONS.md`.
3.  Implement the schema and permission model before building screens.
4.  Deliver the MVP in the sequence in `IMPLEMENTATION_PLAN.md`.
5.  Treat the acceptance criteria and QA checklist as release gates.
6.  Keep this documentation updated as implementation decisions change.

## Non-goals for the first release

-   External client login or client-facing approvals portal.
-   Automated publishing to every social network.
-   Full accounting, GST filing, payroll, or bank reconciliation.
-   AI-generated content as a required workflow.
-   Native mobile applications.
-   Public SaaS tenant self-service and subscription billing.
