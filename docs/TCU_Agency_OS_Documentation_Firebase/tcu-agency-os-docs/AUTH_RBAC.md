# Authentication and Role-Based Access Control

## TCU Agency OS

## 1. Access model

Internal-only workspace for The Creative Unit (`tcu` organization). No public self-registration bypass — new users must be added by an Admin/Superadmin or submit `/signup` for Admin approval before accessing any dashboard data.

Use Firebase Authentication for identity and an organization member document at `organizations/{orgId}/members/{uid}` for role permissions.

### Live TCU-OS Role Hierarchy

| Role key | Display label | Access level |
| --- | --- | --- |
| `SUPERADMIN` | **Founder & Owner (Superadmin)** | Highest unrestricted access across the entire workspace. **Only a Superadmin can appoint, assign, modify, or deactivate any Admin role** (`SUPERADMIN`, `FOUNDER_DIRECTOR`, `HR_MANAGER_PR`, `OWNER`, `ADMIN`). |
| `FOUNDER_DIRECTOR` | Founder & Director (Admin) | Full Admin access across brands, production, finance, team, and settings. |
| `HR_MANAGER_PR` | HR Manager & PR (Admin) | Full Admin access across non-admin team management, HR/PR, brands, production, and finance. Cannot appoint or modify Admin/Superadmin accounts. |
| `EXECUTIVE_MANAGER` | Executive Manager | Full brand, content, shoot, approval, and publishing operations + read-only Finance & Team visibility. |
| `EVENT_FULLSTACK_DEV` | Event Management & Full Stack Developer | Events, shoots, content, tasks, approvals, publishing, and communications (no Finance or User Admin). |
| `UI_UX_GRAPHIC_DESIGNER` | UI/UX & Graphic Designer | Creative assets, content pipeline, design approvals, tasks, and brand specs (no Finance or User Admin). |
| Custom roles | Admin-defined | Created dynamically via `/api/v1/people/roles` and stored in `organizations/{orgId}/customRoles`. |

### Superadmin Enforcement Rules (API-level)

- `POST /api/v1/people/users` — Rejects creating a user with any Admin role unless the caller is `SUPERADMIN` (`403 FORBIDDEN`).
- `PATCH /api/v1/people/users/:userId` — Rejects modifying another Admin/Superadmin account or promoting a member to an Admin role unless the caller is `SUPERADMIN` (`403 FORBIDDEN`). Prevents a `SUPERADMIN` from removing their own `SUPERADMIN` role (`409 CONFLICT`).
- `POST /api/v1/people/access-requests/:requestId` — Rejects approving an access request into any Admin role unless the caller is `SUPERADMIN` (`403 FORBIDDEN`).

## 2. Suggested roles

  -----------------------------------------------------------------------
  Role                                Typical scope
  ----------------------------------- -----------------------------------
  Owner / Director                    Full organization visibility and
                                      control

  Admin                               User management, settings,
                                      operational and finance
                                      administration

  Operations Manager                  All brands and operations; finance
                                      read access configurable

  Account Manager                     Assigned brands, content,
                                      communication, deliverables

  Content Strategist                  Content briefs and planning for
                                      permitted brands

  Production                          Assigned shoots and production
                                      tasks

  Editor / Designer                   Assigned content and draft/final
                                      asset workflow

  Publisher                           Approved content, publication
                                      scheduling, publication metrics

  Finance                             Invoices, payments, expenses,
                                      finance reports

  Viewer                              Read-only access to explicitly
                                      permitted modules
  -----------------------------------------------------------------------

## 3. Permission matrix

Legend: C=create, R=read, U=update, A=approve/decision,
D=archive/delete. "Assigned" means only records for brands/tasks
assigned to the user.

  ----------------------------------------------------------------------------------------------------------------------------------
  Resource            Owner/Admin   Ops Manager   Account Manager         Content    Production   Publisher    Finance   Viewer
  ------------------- ------------- ------------- ----------------------- ---------- ------------ ------------ --------- -----------
  Users & roles       CRUD          R             ---                     ---        ---          ---          ---       ---

  Brand directory     CRUD          CRUD          R/U assigned            R assigned R assigned   R assigned   R         R permitted

  Content             CRUD          CRUD          CRUD assigned           CRUD       R/U assigned R assigned   R         R permitted
                                                                          assigned                                       

  Shoots              CRUD          CRUD          CRUD assigned           R          R/U assigned R            ---       R permitted

  Tasks               CRUD          CRUD          CRUD assigned           CRUD       U assigned   U assigned   R finance R permitted
                                                                          assigned                             tasks     

  Approvals           CRUD          CRUD          A assigned/configurable R/U        R assigned   R            ---       R permitted
                                                                          assigned                                       

  Publishing          CRUD          CRUD          R assigned              R          R            CRUD         R         R permitted
                                                                                                  assigned               

  Deliverable plans   CRUD          CRUD          CRUD assigned           R          R            R            R         R permitted

  Communications      CRUD          CRUD          CRUD assigned           R assigned ---          ---          ---       R permitted

  Invoices/payments   CRUD          R or CRUD by  R assigned or none      ---        ---          ---          CRUD      ---
                                    policy                                                                               

  Expenses            CRUD          R or CRUD by  ---                     ---        ---          ---          CRUD      ---
                                    policy                                                                               

  Reports             All           Operational   Assigned brands         Content    Production   Publishing   Finance   Permitted
                                                                                                                         only
  ----------------------------------------------------------------------------------------------------------------------------------

Configure exact access with permissions, not only role names. Finance
access should default to Owner/Admin/Finance; grant others only
deliberately.

## 4. Authorization requirements

-   Deny by default.
-   Every server action and API route checks permissions.
-   Scope all database queries by organization.
-   For assigned-brand access, verify the user's assignment to the
    requested brand.
-   Never trust a `brandId`, `organizationId`, or `userId` supplied by
    the browser.
-   Re-check permissions on mutations, exports, file download URLs, and
    background jobs.
-   UI-level permission gates are for usability only.
-   Avoid leaking restricted record names or financial data in search
    results, notifications, and activity feeds.

## 5. Authentication requirements

-   Use Firebase Authentication with invitation-only registration.
-   Prefer Google sign-in for managed TCU accounts or verified email/password accounts.
-   Require email verification where email/password is enabled.
-   Use Firebase session cookies for server-rendered protected routes where appropriate; set secure, HTTP-only and same-site attributes.
-   Provide logout and refresh/revocation handling.
-   Deactivate users promptly in both the member document and Firebase Auth.
-   Do not store plaintext passwords or service-account secrets.
-   Require MFA for Owner/Admin/Finance roles where supported by the selected Firebase Auth configuration.

## 6. Audit events

Record: - User invitation, role changes, deactivation. - Brand
archive/reactivation. - Invoice issue, cancellation, payment, refund. -
Expense create/update/approval/payment. - Approval decision and revision
request. - Publication marked published. - Permission/configuration
changes. - File deletion and sensitive exports.

Audit event fields: actor, timestamp, action, entity type/id,
before/after summary, request correlation ID. Avoid recording secrets or
unnecessary personal data.

## 7. Future client access

If a client portal is introduced: - Create a separate CLIENT role. -
Grant access only to explicitly linked brand(s). - Expose only approved
content, agreed feedback actions, and selected reports. - Never expose
internal notes, team workload, expenses, other brands, or internal
approval discussions. - Require a dedicated security review before
release.


## 6. Firebase-specific enforcement

- Enable Firebase Authentication; use invitation-only account creation for the internal team.
- Store membership and role data in `organizations/{orgId}/members/{uid}`. Firebase custom claims may mirror coarse roles for token-aware server checks, but the member document remains the source of truth for assigned brands and fine-grained permissions. Refresh ID tokens after custom-claim changes.
- Firestore Security Rules must deny by default, require `request.auth != null`, verify active membership, and restrict brand-scoped reads/writes using the member's `assignedBrandIds`.
- Never trust role, `organizationId`, owner UID, payment totals, or approval status sent by the browser. Validate them in rules and trusted services.
- Firebase Admin SDK bypasses Firestore Security Rules. Every Admin SDK route, server action and Cloud Function must call the shared RBAC service before reading or writing protected records.
- Finance writes, invoice issuance, payment recording, role changes, approval decisions and audit events should be server-only. Client SDK access should be limited to explicitly permitted operational reads and safe low-risk updates.
- Cloud Storage Rules must check authenticated membership, allowed file category/path, MIME type and maximum size. Use server-authorized downloads for sensitive finance files.
- Enable Firebase App Check for supported web clients after testing; it is an abuse-reduction layer, not a replacement for authentication or authorization.

### Security Rules baseline (illustrative; test before deployment)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false; // deny by default
    }
  }
}
```

Add explicit collection-level matches only after defining the allowed roles and brand scope for that collection. Do not add a blanket `allow read: if member(orgId)` rule: it would expose finance and other restricted records to every active member. For example, finance collections should remain server-only for the MVP; operational read rules should check both active membership and the specific permission/assigned-brand condition.

This starter intentionally denies all client writes. Add explicit collection-level rules only for the operations that genuinely need direct client SDK writes, and cover them with Emulator Suite tests. Do not deploy broad `allow read, write: if request.auth != null` rules.
