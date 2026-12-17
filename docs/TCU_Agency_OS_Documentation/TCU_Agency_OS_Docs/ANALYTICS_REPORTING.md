# Analytics and Reporting Specification

## TCU Agency OS

## 1. Principles

-   Every metric has a written definition.
-   Dashboards distinguish planned, approved, scheduled, published,
    invoiced, and collected values.
-   Date range and brand filters must be visible.
-   Metrics should link to the underlying records.
-   Historical values should remain reproducible where possible.

## 2. Agency overview KPIs

-   Active brands: brands with Active status at selected point/date.
-   Content in production: content items in IN_PRODUCTION.
-   Pending approvals: approval records with PENDING status.
-   Published this period: publication records marked PUBLISHED with
    publishedAt in range.
-   Upcoming shoots: scheduled shoots with startsAt in future range.
-   Overdue tasks: non-completed tasks whose dueAt is before now.
-   Outstanding receivables: invoice balance \> 0 for issued invoices.
-   Collected revenue: successful payments in selected date range.
-   Recorded expenses: expenses marked Paid in selected date range.

## 3. Brand report

-   Monthly targets by content type.
-   Delivered count and completion percentage.
-   Upcoming content and shoots.
-   Pending approvals.
-   Published posts by platform.
-   Reach, views, engagement totals where available.
-   Invoiced amount, collected amount, outstanding amount.

## 4. Deliverable reporting

For each content type: - Target - Planned - In production - Awaiting
approval - Approved - Published/delivered - Remaining - Completion
percentage

Do not add statuses together if records can appear in multiple linked
workflow entities; count canonical content/deliverable records using the
agreed counting rule.

## 5. Content performance

Per publication: - Platform - Published date - Reach - Views - Likes -
Comments - Shares - Saves - Engagement rate only if denominator and
formula are explicitly defined.

Potential formula:
`engagementRate = (likes + comments + shares + saves) / reach * 100`
Only display where reach is available and greater than zero. Label it as
a chosen internal calculation, not a universal platform metric.

## 6. Finance reporting

Show separately: - Invoice value issued in period. - Cash collected in
period. - Current outstanding balance. - Overdue receivables. - Expenses
paid in period. - Net recorded cash movement = collected payments − paid
expenses.

Do not label this as accounting profit or statutory financial result.

## 7. Team workload

-   Open tasks per person.
-   Overdue tasks.
-   Tasks due in next 7 days.
-   Completed tasks in selected period.
-   Estimated workload hours only if estimatedMinutes is consistently
    captured.

Task count alone is a rough workload indicator, not a measure of effort
or performance.

## 8. Export requirements

-   CSV export respects active filters and permissions.
-   Export includes generated timestamp and timezone.
-   Sensitive finance exports are restricted and audit logged.
-   Use UTF-8 and stable column names.
