# Security and Privacy

## TCU Agency OS

## 1. Security objectives

Protect client information, unpublished creative work, team data,
invoices, payment records, and internal business operations.

## 2. Baseline controls

-   Invitation-only user registration.
-   Secure authentication and session handling.
-   Server-side authorization on every protected operation.
-   Organization and brand scoping in database queries.
-   Least-privilege role assignments.
-   MFA recommended for Owner, Admin, and Finance.
-   HTTPS in all environments outside local development.
-   Secrets stored in hosting secret manager, never committed.
-   Input validation and output encoding.
-   Rate limits for sensitive endpoints.
-   Secure headers and appropriate Content Security Policy.
-   Dependency scanning and timely security updates.

## 3. File security

-   Private object storage buckets.
-   Short-lived signed URLs.
-   MIME type, extension, and size validation.
-   Malware scanning where supported.
-   No public URLs for invoices, receipts, raw footage, or unpublished
    drafts.
-   Restrict downloads based on the related entity's permissions.
-   Log sensitive file access where appropriate.

## 4. Financial data

-   Restrict finance module to Owner/Admin/Finance by default.
-   Keep invoice, payment, and expense records separately.
-   Use exact decimal or integer minor-unit arithmetic.
-   Audit invoice issue/cancel, payment, refund, and expense state
    changes.
-   Never store card credentials or banking passwords.
-   Mask transaction references in broad operational views if needed.

## 5. Privacy principles

-   Collect only information needed for agency operations.
-   Avoid storing unnecessary personal information about client contacts
    or team members.
-   Define retention periods for inactive client records,
    communications, and attachments.
-   Support data export for authorized administrators.
-   Define a deletion/retention process that preserves required
    financial and audit history.
-   Do not use client creative assets for unrelated purposes.

## 6. Audit and incident response

-   Maintain structured application logs and audit events.
-   Do not log passwords, session tokens, secrets, or full payment
    proofs.
-   Establish an incident contact and escalation process.
-   On suspected compromise: revoke sessions, disable affected accounts,
    rotate secrets, preserve logs, assess exposed records, and notify
    affected parties as appropriate.

## 7. Backup and recovery

-   Automated database backups.
-   Point-in-time recovery if supported by the database provider.
-   Object storage versioning or backup policy for critical files.
-   Define recovery point objective (RPO) and recovery time objective
    (RTO) before production.
-   Test restoration periodically; a backup is not verified until
    restored successfully.
