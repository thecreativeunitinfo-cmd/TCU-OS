# TCU Agency OS Documentation Pack

Generated documentation files:

-   README.md
-   PRD.md
-   DESIGN.md
-   ARCHITECTURE.md
-   DATABASE_SCHEMA.md
-   API_SPEC.md
-   AUTH_RBAC.md
-   WORKFLOWS.md
-   IMPLEMENTATION_PLAN.md
-   TESTING_QA.md
-   SECURITY_PRIVACY.md
-   DEPLOYMENT.md
-   ANALYTICS_REPORTING.md
-   DECISIONS.md
-   .env.example


## Root Workspace Docs

- [../../IMPLEMENTATION_PLAN.md](../../IMPLEMENTATION_PLAN.md)
- [../../OPERATIONS_RUNBOOK.md](../../OPERATIONS_RUNBOOK.md)
- [../../CHANGELOG.md](../../CHANGELOG.md)
- [../../login.md](../../login.md)

## Backend baseline

Firebase Authentication + Cloud Firestore (NoSQL) + Cloudflare R2 (file storage) + Cloudflare Pages (`@opennextjs/cloudflare`). See `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `AUTH_RBAC.md`, and `DEPLOYMENT.md`.

- `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json` — starter reference configs (live copies are version-controlled at repo root).
