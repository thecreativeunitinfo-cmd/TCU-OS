# Deployment and Operations

## TCU Agency OS

## 1. Environments

-   Local: developer machines; synthetic or sanitized data only.
-   Development: shared integration environment.
-   Staging: production-like environment for QA and user acceptance.
-   Production: live TCU operations.

Use separate databases and storage buckets per environment.

## 2. Environment variables

See `.env.example`. Never commit real credentials. Validate required
variables at application startup.

## 3. Deployment sequence

1.  Run lint, type-check, unit tests, and build.
2.  Apply database migrations to staging.
3.  Run integration and E2E smoke tests.
4.  Obtain product/operations sign-off.
5.  Back up production database.
6.  Apply backward-compatible migration.
7.  Deploy application.
8.  Run health checks and critical workflow smoke test.
9.  Monitor errors and performance.
10. Roll back application or execute documented migration recovery if
    necessary.

## 4. Database migration policy

-   Use version-controlled migrations.
-   Never manually change production schema outside the migration
    process.
-   Prefer additive changes first.
-   For destructive changes, use expand-and-contract migrations.
-   Test migrations on a production-like dataset.
-   Back up before risky migrations.

## 5. Monitoring

Monitor: - Application error rate. - API latency. - Database CPU,
storage, connection count, and slow queries. - Failed background jobs. -
File upload/download failures. - Authentication failures and suspicious
activity. - Scheduled job execution and notification delivery.

## 6. Operational runbooks

Maintain runbooks for: - Database restore. - User access revocation. -
Secret rotation. - Failed migration. - Object storage access issue. -
Email/notification provider outage. - Data export request. - Suspected
unauthorized access.

## 7. Suggested initial service topology

-   Next.js application on managed hosting.
-   Managed PostgreSQL with automated backups.
-   S3-compatible object storage.
-   Managed email provider if notifications are enabled.
-   Error monitoring and uptime checks.

Choose providers based on budget, data residency, reliability, and
operational familiarity. Avoid hard-coding provider-specific behavior
into domain logic.
