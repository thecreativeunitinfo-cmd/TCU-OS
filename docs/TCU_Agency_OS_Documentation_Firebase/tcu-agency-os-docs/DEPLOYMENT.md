# Deployment and Operations

## TCU Agency OS

## 1. Environments

-   Local: developer machines; synthetic or sanitized data only.
-   Development: shared integration environment.
-   Staging: production-like environment for QA and user acceptance.
-   Production: live TCU operations.

Use separate Firebase projects (including Auth, Firestore and Storage) for development, staging and production.

## 2. Environment variables

See `.env.example`. Never commit real credentials. Validate required
variables at application startup.

## 3. Deployment sequence

1.  Run lint, type-check, unit tests, and build.
2.  Deploy Firestore Security Rules, Storage Rules, indexes and Cloud Functions to staging.
3.  Run integration and E2E smoke tests.
4.  Obtain product/operations sign-off.
5.  Verify the latest scheduled Firestore export and backup.
6.  Deploy backward-compatible rules/index/function changes before application code when required.
7.  Deploy application.
8.  Run health checks and critical workflow smoke test.
9.  Monitor errors and performance.
10. Roll back application or execute documented migration recovery if
    necessary.

## 4. Firestore schema evolution and backup policy

Firestore is schemaless, but application document shapes are not.
- Keep TypeScript/Zod document schemas version-controlled.
- Add fields compatibly; deploy readers that accept old and new shapes before backfilling.
- Use a `schemaVersion` field for documents requiring controlled transformations.
- Run idempotent Admin SDK migration scripts in batches; log progress and support restart/resume.
- For field renames or structural changes, use expand-and-contract: dual-read/write temporarily, backfill, then remove old fields in a later release.
- Version-control and deploy `firestore.rules`, `storage.rules` and `firestore.indexes.json`.
- Configure scheduled Firestore exports to a separate protected Cloud Storage bucket; test restore procedures. Exports are not a substitute for point-in-time recovery where that capability is required.
- Test migrations and restore procedures against a staging project before production.

## 5. Monitoring

Monitor: - Application error rate. - API latency. - Firestore read/write volume, document size, quota usage, latency, index errors and function failures. - Failed background jobs. -
File upload/download failures. - Authentication failures and suspicious
activity. - Scheduled job execution and notification delivery.

## 6. Operational runbooks

Maintain runbooks for: - Firestore export restore and data migration rollback. - User access revocation. -
Secret rotation. - Failed migration. - Object storage access issue. -
Email/notification provider outage. - Data export request. - Suspected
unauthorized access.

## 7. Suggested initial service topology

-   Next.js application on managed hosting.
-   Cloud Firestore with scheduled exports/backups to a separate protected Cloud Storage bucket.
-   Firebase Cloud Storage with restrictive Storage Rules and lifecycle/retention policies.
-   Managed email provider if notifications are enabled.
-   Error monitoring and uptime checks.

Choose providers based on budget, data residency, reliability, and
operational familiarity. Avoid hard-coding provider-specific behavior
into domain logic.
