# Testing and QA Strategy

## TCU Agency OS

## 1. Test layers

-   Unit tests: business rules, money calculations, status transitions,
    date logic.
-   Integration tests: database repositories, services, permission
    enforcement, Firestore transactions and batched writes.
-   End-to-end tests: complete user workflows in a browser.
-   Security tests: access control, IDOR, upload/download authorization,
    input validation.
-   Manual exploratory tests: responsive layouts, usability, data
    import, operational edge cases.

## 2. Critical test scenarios

### Authentication and access

-   Unauthenticated user cannot access dashboard or API data.
-   Deactivated user cannot continue using an existing session.
-   Account Manager sees only assigned brands if restricted.
-   Finance user can access invoices and expenses.
-   Production user cannot access finance records.
-   Changing a URL ID cannot expose another restricted brand's data.
-   Export endpoints enforce the same permissions as screens.

### Brands

-   Seed creates exactly 10 placeholders with stable unique codes.
-   Brand display name can change without changing brand code.
-   Archived brand remains visible in historical reports.
-   Duplicate brand code is rejected.

### Content and production

-   Content cannot be created without a valid brand.
-   Content can link to multiple platforms.
-   Content can link to a shoot and multiple tasks.
-   Shoot conflict warning appears for overlapping crew assignments.
-   Cancelled shoot does not silently cancel linked content.
-   Revision history is retained.

### Approvals

-   Internal review and client approval remain distinct.
-   Only authorized reviewer can decide.
-   Revision Required requires feedback.
-   Approval decision records actor and timestamp.
-   Previous feedback remains available.

### Publishing

-   Scheduled item is not counted as published.
-   Mark-published requires actual publish date.
-   Duplicate publication for same platform is handled according to
    product rule.
-   Metrics can be updated without overwriting publication metadata.

### Deliverables

-   Target and delivered counts are correct.
-   Cross-posting counting policy is applied consistently.
-   Cancelled content does not count.
-   Manual delivery exception requires reason and actor.
-   Zero target does not cause division-by-zero.

### Finance

-   Invoice totals equal line item totals plus applicable
    taxes/adjustments.
-   Multiple partial payments calculate correct balance.
-   Duplicate idempotency key does not create duplicate payment.
-   Payment cannot exceed balance unless explicit overpayment handling
    exists.
-   Overdue status updates correctly based on due date and balance.
-   Expense totals are separate from invoice revenue.
-   Currency mismatch is rejected.
-   Monetary arithmetic is exact.

### Communications and tasks

-   Follow-up due today appears on attention list.
-   Resolved follow-up no longer appears as overdue.
-   Completed task has completion timestamp.
-   Blocked task requires blocker reason.

## 3. Example financial unit cases

  -------------------------------------------------------------------------
       Invoice total         Successful   Expected balance Expected status
                               payments                    
  ------------------ ------------------ ------------------ ----------------
             ₹25,000                 ₹0            ₹25,000 Issued/Pending

             ₹25,000            ₹10,000            ₹15,000 Partially Paid

             ₹25,000            ₹25,000                 ₹0 Paid

             ₹25,000            ₹30,000           Explicit Review required
                                               overpayment 
                                                  handling 
  -------------------------------------------------------------------------

Status is time-dependent: an unpaid invoice becomes Overdue only after
its due date passes.

## 4. End-to-end smoke test

1.  Admin signs in.
2.  Admin edits Brand 01 details.
3.  Account Manager creates December deliverable plan.
4.  Strategist creates a Reel content item.
5.  Manager schedules a shoot and assigns crew.
6.  Crew marks shoot complete and attaches raw footage link.
7.  Editor completes task and submits draft.
8.  Reviewer requests revision.
9.  Editor uploads revised draft.
10. Reviewer approves internal review.
11. Client approval is recorded.
12. Publisher schedules and publishes the post.
13. Metrics are recorded.
14. Deliverable progress updates.
15. Finance creates invoice for the brand.
16. Finance records partial payment.
17. Finance adds an internal production expense.
18. Director verifies dashboard totals and audit history.

## 5. Release checklist

-   [ ] All P0 acceptance criteria pass.
-   [ ] Role/permission matrix tests pass.
-   [ ] No critical/high unresolved security issues.
-   [ ] Database migration tested on staging.
-   [ ] Backup and restore tested.
-   [ ] Error monitoring configured.
-   [ ] Environment secrets configured securely.
-   [ ] CSV exports reviewed for privacy.
-   [ ] Mobile/tablet core flows reviewed.
-   [ ] User training and support process ready.
