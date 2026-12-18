# TCU-OS Operations, Deployment & Recovery Runbook

Canonical reference for deploying, automating, monitoring, and recovering **TCU Agency OS** (`tcu-os`).

---

## 1. Pre-Deploy Security & Secrets Checklist

Before exposing any staging or production environment:

1. **Auth Enforcement:** Ensure `ENABLE_AUTH=true` in runtime secrets (never `false` in shared/production environments).
2. **Cron Secret:** Generate a strong secret (`openssl rand -hex 32`) and store as `CRON_SECRET`.
3. **Cloudflare Pages Secrets (`wrangler pages secret put <KEY> --project-name tcu-os`):**
   - `ENABLE_AUTH` (`"true"`)
   - `CRON_SECRET`
   - `FIREBASE_PROJECT_ID` (`tcu-os`)
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY`
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`
4. **Firebase Authorized Domains:** `tcu-os.pages.dev` and `localhost` are authorized in Firebase Auth `authorizedDomains`.
5. **Cloudflare R2 CORS:** Confirm the `tcu-os` bucket CORS policy allows `PUT` / `GET` from `https://tcu-os.pages.dev` for browser draft/receipt uploads.

---

## 2. Standard Deployment Sequence (Cloudflare Pages)

**Cloudflare Pages project (`tcu-os`) configuration:**
- **Production domain:** `https://tcu-os.pages.dev`
- **Build command:** `npm run pages:build` (`opennextjs-cloudflare build && node scripts/build-pages.mjs`)
- **Build output directory:** `.pages-dist`
- **Dependencies install:** `npm ci` automatically runs `postinstall` (`node scripts/patch-protobuf-cloudflare.mjs`) to patch `protobufjs`, `gaxios`, and `google-gax` for eval-free V8 execution and native `globalThis.fetch` in `workerd`. `scripts/build-pages.mjs` injects the `node:module` `createRequire` shim + `workerd` stubs (`tty.isatty`, `child_process`, `worker_threads`, `vm`) and writes `_routes.json`.

```bash
# 1. Verify code quality & tests
npm run lint
npm run typecheck
npm test
npm run test:rules   # requires Java JDK

# 2. Deploy Firestore Rules & Indexes BEFORE app code
firebase deploy --only firestore:rules,firestore:indexes

# 3. Build & deploy to Cloudflare Pages
npm run pages:deploy # runs pages:build + wrangler pages deploy .pages-dist --project-name tcu-os --branch main --no-bundle

# 4. Smoke-check health & auth boundary
curl -fsS https://tcu-os.pages.dev/api/v1/health
```

---

## 3. Scheduled Automation (`Asia/Kolkata`)

- **Daily Ops Digest:** `POST /api/v1/jobs/daily-digest`
  - Auth: `Authorization: Bearer $CRON_SECRET` (or authenticated Admin / Executive Manager)
  - Schedule: `09:00 Asia/Kolkata` (`30 3 * * *` UTC) via `.github/workflows/daily-digest.yml`
  - Idempotency: Guaranteed by `organizations/tcu/jobRuns/daily-digest_YYYY-MM-DD` and deterministic notification `dedupeKey` IDs.
- **Monthly Rollover (Plans & Draft Invoices):** `POST /api/v1/jobs/monthly-rollover`
  - Body: `{ "month": "YYYY-MM", "mode": "both" | "plans" | "invoices", "dryRun": false }`
  - Auth: `Authorization: Bearer $CRON_SECRET` (or Admin with `invoices:create` + `deliverablePlans:create`) — also triggerable from **Finance → Monthly Rollover**.
  - Idempotency: Plans use deterministic IDs (`{brandId}_{YYYY-MM}`); invoices skip any active/non-cancelled invoice matching the same `brandId` + `billingPeriodStart`.
- **Client Approval Share Links:** Generated per approval via `POST /api/v1/production/approvals/[approvalId]/share-link` (revoked via `DELETE`). Raw tokens are never stored—only SHA-256 hashes under `clientShareLinks/{tokenHash}` with 14-day expiry. Public view/decision route: `/share/approvals/[token]`.
- **In-App Alert Automation (No Email Integration):** Email/Resend integration has been intentionally removed. Notifications for new DMs, meeting invites, role/access updates, tasks, approvals, shoots, and daily digests are delivered via the in-app alert system (`organizations/tcu/notifications` through `createNotifications` in `src/features/notifications/services/notification-writer.ts`).

---

## 4. Firestore Backups & Staging Restore Drill

1. Create an isolated backup bucket (e.g., `gs://tcu-os-firestore-backups`) in the same region as `tcu-os`.
2. Configure scheduled exports via Google Cloud Scheduler / `gcloud`:
   ```bash
   gcloud firestore exports gs://tcu-os-firestore-backups/$(date +%F) --project=tcu-os
   ```
3. Quarterly **Restore Drill** (staging project only, never directly over prod):
   ```bash
   gcloud firestore import gs://tcu-os-firestore-backups/<YYYY-MM-DD> --project=<tcu-os-staging>
   ```
   Verify document counts across `brands`, `contentItems`, `invoices`, `payments`, `expenses`, and `auditEvents`.

---

## 5. Incident & Access Revocation Runbooks

- **Revoke User Access Immediately:** Disable/deactivate member in `/people/team` (`isActive: false`) -> server session checks + Firestore rules immediately block all reads/writes, even for active cookies.
- **Secret Rotation:** Rotate R2 API token or `CRON_SECRET` in Cloudflare Workers secrets and update Firebase Service Account key if compromised (revoke old key in Google Cloud IAM after rollout).
- **App Rollback:** Redeploy the previous healthy Worker version in Cloudflare Dashboard → Workers & Pages → `tcu-os` → Deployments.
