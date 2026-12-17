# Operational Workflows

## TCU Agency OS

## 1. Brand onboarding

1.  Admin or Account Manager creates brand using next stable brand code.
2.  Add primary contact and contact details.
3.  Set package, monthly fee, currency, start date, renewal date, and
    account manager.
4.  Create initial deliverable plan for the first billing period.
5.  Add shared drive and brand asset links.
6.  Confirm brand status as Active after onboarding checklist is
    complete.

## 2. Monthly planning

1.  Account Manager opens the brand's next period.
2.  Selects package commitments and targets by content type.
3.  Strategist creates planned content items.
4.  Assign owner and planned/publish dates.
5.  Manager reviews feasibility against team capacity and shoot
    requirements.
6.  Mark plan Active.

## 3. Content production lifecycle

Recommended state path:

``` text
BACKLOG
  -> PLANNED
  -> IN_PRODUCTION
  -> IN_REVIEW
  -> APPROVED
  -> READY_TO_PUBLISH
  -> PUBLISHED
```

Alternative transitions: - IN_REVIEW -\> IN_PRODUCTION (revision
requested) - Any non-published state -\> CANCELLED (with reason) -
APPROVED -\> IN_REVIEW only through an explicit reopened review event

Keep workflow status separate from shoot status, task status, approval
status, and publication status. These represent different things.

## 4. Shoot workflow

1.  Create shoot with brand, time, location, type, and linked content.
2.  Assign photographer/videographer/crew.
3.  Add shot list, props, equipment, and reference links.
4.  Check scheduling conflicts.
5.  Confirm Scheduled.
6.  After shoot, mark Completed and add raw footage handoff link.
7.  Create/complete editing tasks.

## 5. Editing and review

1.  Assign editor and due date.
2.  Editor marks task In Progress.
3.  Upload or link draft.
4.  Submit for Internal Review.
5.  Reviewer approves or requests revision with specific feedback.
6.  If client approval is required, submit separate Client Approval
    record.
7.  Record final export and mark content Approved.
8.  Publisher can now schedule the publication.

A revision should increment the revision count and preserve all previous
feedback.

## 6. Publishing

1.  Create publication record for each platform.
2.  Set scheduled date and publisher.
3.  Publisher confirms schedule.
4.  After actual publication, mark Published and record actual date and
    URL.
5.  Capture performance metrics after the chosen reporting interval.
6.  Update monthly deliverable progress according to the agreed counting
    rule.

## 7. Monthly deliverable counting

Recommended default: - A content idea is not delivered. - A shoot being
completed is not delivered. - A draft or approval is not delivered. - A
publication marked Published counts as delivered. - If a contracted
deliverable is intentionally not published (e.g. story asset delivered
directly), an authorized manager may mark it delivered with a reason and
evidence link. - Decide whether cross-posting counts once or once per
platform at package setup; default recommendation is one creative
deliverable counts once unless the contract explicitly counts channel
placements separately.

## 8. Task workflow

``` text
NOT_STARTED -> IN_PROGRESS -> REVIEW -> COMPLETED
                    |             |
                    v             v
                  BLOCKED <--- REVISION
```

Tasks must have an owner and due date unless deliberately left
unassigned in an intake queue. Blocked tasks require a blocker note.
Completion records timestamp and actor.

## 9. Invoice and collection workflow

1.  Finance creates invoice draft linked to brand and billing period.
2.  Add line items and optional tax fields.
3.  Validate totals and invoice number.
4.  Issue invoice; record issue and due dates.
5.  Record one or more payments as they arrive.
6.  Calculate outstanding balance from successful payments.
7.  Set status Paid when balance reaches zero; Partially Paid when some
    amount is collected; Overdue when due date has passed and balance
    remains.
8.  Record refunds/credit notes through explicit finance actions, not by
    editing historical payment amounts.
9.  Attach invoice and payment proof where available.

## 10. Expense workflow

1.  Record expense category, payee, date, amount, currency, and brand
    attribution if applicable.
2.  Attach receipt.
3.  Mark Planned/Pending.
4.  When paid, record payment method, paid-by user, and paid date.
5.  Finance reviews monthly expense report.

## 11. Client communication workflow

1.  Log interaction against brand.
2.  Capture channel, contact, date, and concise factual summary.
3.  Set Pending From: TCU, Client, Vendor, or None.
4.  If action is required, set follow-up date.
5.  Close when resolved.
6.  Dashboard highlights due and overdue follow-ups.

## 12. Notifications

MVP notification events: - Task assigned or reassigned. - Task due soon
or overdue. - Shoot scheduled or changed. - Approval submitted,
approved, or revision requested. - Publication approaching. - Invoice
due or overdue. - Follow-up due.

Avoid excessive notifications. Allow users to configure digest vs
immediate alerts where practical.
