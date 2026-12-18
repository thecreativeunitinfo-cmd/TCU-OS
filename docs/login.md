# Login & Authentication Details — TCU Agency OS

This document describes how authentication works in TCU Agency OS, how to sign in locally using the Firebase Emulator Suite, and how to configure production Firebase Authentication.

> **Security Policy:** Never commit real user passwords, API secrets, or Firebase Admin private keys to source control. Use `.env.local` for local secrets and hosting secret managers for staging/production.

---

## 1. How Authentication Works

TCU Agency OS is **invitation-only** for internal team members, with separate **Sign In** (`/login`) and **Sign Up** (`/signup`) pages:

1. **Sign Up / Accept Invitation (`/signup`):** First-time invited users register at [signup/page.tsx](file:///d:/TCU%20Ops/src/app/signup/page.tsx):
   - **Email & Password:** Calls `POST /api/v1/auth/signup` ([signup/route.ts](file:///d:/TCU%20Ops/src/app/api/v1/auth/signup/route.ts)), which verifies an active `PENDING` non-expired invitation, creates the Firebase Auth account, provisions `organizations/tcu/members/{uid}` + `users/{uid}`, marks the invitation `ACCEPTED`, syncs custom claims, and writes an `INVITATION_ACCEPTED` audit event—then signs in and exchanges for a session cookie.
   - **Google:** Signs in via Google popup, verifies a pending invitation, and activates membership via `POST /api/v1/people/invitations/accept`.
2. **Sign In (`/login`):** Returning users sign in at [login/page.tsx](file:///d:/TCU%20Ops/src/app/login/page.tsx) via Email/Password or Google.
3. **Session Exchange (`POST /api/v1/auth/session`):** [session/route.ts](file:///d:/TCU%20Ops/src/app/api/v1/auth/session/route.ts) verifies an active `organizations/tcu/members/{uid}` (`isActive === true`) or a `PENDING` invitation and mints an HTTP-only `tcu_session` cookie (5-day expiration).
4. **Route & API Protection:** Every dashboard page under `(dashboard)` checks `requireSession()` in [layout.tsx](file:///d:/TCU%20Ops/src/app/%28dashboard%29/layout.tsx) (using `verifySessionCookie(..., true)` so revoked/disabled accounts are rejected immediately).

---

## 2. Bootstrap Owner Account (`seed.ts`)

Running `npm run seed` executes [seed.ts](file:///d:/TCU%20Ops/scripts/seed.ts), which creates an idempotent pending `OWNER` invitation (`organizations/tcu/invitations/bootstrap-owner`):

| Field | Default Value | Env Override |
|---|---|---|
| **Email** | `thecreativeunit.info@gmail.com` | `SEED_OWNER_EMAIL` |
| **Display Name** | `Shubham S. Toke` | `SEED_OWNER_NAME` |
| **Role** | `OWNER` | — |
| **Organization ID** | `tcu` | `TCU_ORG_ID` |

---

## 3. Local Development Login (Firebase Emulator Suite)

### Prerequisites
- Node.js 22+ / 24+
- Java JDK (e.g., Eclipse Temurin 21) required by Firebase Local Emulator Suite (`Firestore`, `Auth`, `Storage`).

### Step-by-Step Local Sign-In
1. **Create `.env.local`** from [`.env.example`](file:///d:/TCU%20Ops/.env.example):
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Ensure emulator variables are set in `.env.local`:
   ```env
   NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
   ```
2. **Start Firebase Emulators** (Terminal 1):
   ```powershell
   npm run emulators
   ```
3. **Seed Organization, `BR01`–`BR10`, and Bootstrap Owner Invite** (Terminal 2):
   ```powershell
   $env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
   npm run seed
   ```
4. **Create the Bootstrap User in Auth Emulator:**
   - Open the Firebase Emulator UI at `http://127.0.0.1:4000/auth`.
   - Click **Add user**.
   - Enter the bootstrap email (`thecreativeunit.info@gmail.com`, or your `SEED_OWNER_EMAIL`) and choose a local development password.
5. **Start Next.js & Sign In:**
   ```powershell
   npm run dev
   ```
   - Visit `http://localhost:3000/login` and sign in with the email and password created in step 4.
   - Your first login automatically accepts the `bootstrap-owner` invitation and redirects to `/overview`.

---

## 4. Inviting Additional Team Members

Once signed in as `OWNER` or `ADMIN`, invite team members via `POST /api/v1/people/invitations`:

```json
{
  "email": "member@thecreativeunit.in",
  "displayName": "Team Member Name",
  "role": "ACCOUNT_MANAGER",
  "assignedBrandIds": ["BR01", "BR02"],
  "expiresInDays": 7
}
```

Supported roles (defined in [domain.ts](file:///d:/TCU%20Ops/src/types/domain.ts)):
- `OWNER`, `ADMIN`, `OPS_MANAGER`
- `ACCOUNT_MANAGER`, `CONTENT_STRATEGIST`, `PRODUCTION`, `EDITOR`, `PUBLISHER`
- `FINANCE`, `FREELANCER`, `VIEWER`

> **Temporary Local Bypass (`ENABLE_AUTH=false`):** Setting `ENABLE_AUTH=false` in `.env.local` bypasses cookie verification strictly for local development (`next dev`). Always set `ENABLE_AUTH=true` in staging and production environments.

### Deactivating a User
Updating `isActive: false` via `PATCH /api/v1/people/users/{userId}` immediately:
1. Marks `organizations/tcu/members/{uid}.isActive = false`.
2. Disables the user in Firebase Auth (`disabled: true`) and revokes refresh tokens.
3. Records a `MEMBER_UPDATED` event in `auditEvents`.

---

## 5. Production / Staging Firebase Setup

1. Create separate Firebase projects (`tcu-agency-os-dev`, `tcu-agency-os-staging`, `tcu-agency-os-prod`).
2. In **Firebase Console → Authentication → Sign-in method**:
   - Enable **Google** and **Email/Password**.
   - Ensure `tcu-os.pages.dev` and `localhost` are listed under **Authorized domains** (configured in Firebase Auth `authorizedDomains`).
   - Any valid email domain (`@gmail.com`, custom agency domains, etc.) and Google sign-in can create or access an account on `/signup` or `/login`. Password reset (**Forgot password?**) is available on `/login`, while logged-in password changes live in **My Profile** (`/profile`).
3. Populate `NEXT_PUBLIC_FIREBASE_*` and server-only Admin SDK credentials (or attach a GCP service account via Application Default Credentials) in your hosting environment—never in `.env.example` or Git.
4. Set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` in staging and production.
