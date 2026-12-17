# Authentication and Role-Based Access Control

## TCU Agency OS

## 1. Access model

MVP is internal-only. There is one TCU organization with multiple
internal users. No client accounts or external portal are included.

Use organization membership plus role permissions. A user can have more
than one role if required, but permission evaluation should be explicit
and testable.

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

-   Use managed identity or a maintained authentication library.
-   Prefer email verification and invitation-only registration.
-   Require strong passwords or SSO where supported.
-   Enforce secure, HTTP-only, same-site cookies for session-based auth.
-   Provide logout and session revocation.
-   Deactivate users promptly when access is no longer required.
-   Do not store plaintext passwords or provider secrets.
-   Consider MFA for Owner/Admin/Finance roles.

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
