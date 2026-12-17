# API Specification

## TCU Agency OS

## 1. API conventions

Base path: `/api/v1`

-   JSON request and response bodies.
-   ISO 8601 timestamps; date-only fields use `YYYY-MM-DD`.
-   IDs are Firestore document IDs (opaque strings); never assume UUID format.
-   All endpoints require authentication unless explicitly marked
    public.
-   All protected endpoints enforce organization membership and
    role/record permissions server-side.
-   Use cursor or page-based pagination for lists.
-   Validate request bodies with Zod or equivalent.
-   Return stable error codes.
-   Use idempotency keys for payment creation and other retry-sensitive
    operations.

### Standard list response

``` json
{
  "data": [],
  "pagination": {
    "nextCursor": null,
    "hasMore": false
  }
}
```

### Standard error response

``` json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": []
  }
}
```

## 2. Authentication and identity

Prefer provider-managed login/session. Application endpoints: -
`GET /api/v1/me` --- current user, memberships, permissions. -
`GET /api/v1/users` --- list team users (admin/manager). -
`POST /api/v1/invitations` --- invite user (admin). -
`PATCH /api/v1/users/:userId` --- update role or active state (admin).

## 3. Brands

-   `GET /brands` --- list, filter by status, manager, search.
-   `POST /brands` --- create brand.
-   `GET /brands/:brandId` --- brand detail.
-   `PATCH /brands/:brandId` --- update fields.
-   `POST /brands/:brandId/archive` --- archive without destroying
    history.
-   `GET /brands/:brandId/summary` --- operational summary.

Create example:

``` json
{
  "brandCode": "BR11",
  "name": "Example Brand",
  "status": "ONBOARDING",
  "packageName": "Standard",
  "monthlyFeePaise": 2500000,
  "currency": "INR",
  "accountManagerId": "firestore-user-document-id"
}
```

## 4. Content

-   `GET /content` --- filters: brandId, type, platform, status,
    ownerId, priority, dateFrom, dateTo.
-   `POST /content` --- create content item.
-   `GET /content/:contentId` --- detail with linked
    production/review/publication summaries.
-   `PATCH /content/:contentId` --- update editable fields.
-   `POST /content/:contentId/archive` --- archive.
-   `POST /content/:contentId/platforms` --- add platform.
-   `DELETE /content/:contentId/platforms/:platformId` --- remove
    platform if no dependent publication exists.

## 5. Production and shoots

-   `GET /shoots`
-   `POST /shoots`
-   `GET /shoots/:shootId`
-   `PATCH /shoots/:shootId`
-   `POST /shoots/:shootId/crew`
-   `POST /shoots/:shootId/content`
-   `GET /tasks`
-   `POST /tasks`
-   `GET /tasks/:taskId`
-   `PATCH /tasks/:taskId`
-   `POST /tasks/:taskId/complete`

Shoot create example:

``` json
{
  "brandId": "firestore-brand-document-id",
  "title": "December product shoot",
  "startsAt": "2026-12-20T05:00:00.000Z",
  "endsAt": "2026-12-20T09:00:00.000Z",
  "timezone": "Asia/Kolkata",
  "location": "Studio location",
  "shootType": "PRODUCT"
}
```

## 6. Approvals

-   `GET /approvals` --- filter by brand, status, reviewType, reviewer.
-   `POST /approvals` --- submit item for review.
-   `GET /approvals/:approvalId`
-   `POST /approvals/:approvalId/decisions` --- approve, request
    revision, reject.
-   `POST /approvals/:approvalId/feedback` --- append feedback.

Decision example:

``` json
{
  "decision": "REVISION_REQUIRED",
  "feedback": "Please replace the opening shot and update the end card."
}
```

Do not allow a client-side status patch to bypass the decision endpoint.
Decision endpoint must record actor, timestamp, and feedback in a
transaction.

## 7. Publishing

-   `GET /publications`
-   `POST /publications`
-   `GET /publications/:publicationId`
-   `PATCH /publications/:publicationId`
-   `POST /publications/:publicationId/mark-published`
-   `POST /publications/:publicationId/metrics`

Mark published example:

``` json
{
  "publishedAt": "2026-12-22T12:30:00.000Z",
  "postUrl": "https://example.com/post",
  "publishedById": "firebase-auth-uid"
}
```

## 8. Monthly deliverables

-   `GET /deliverable-plans?brandId=&period=`
-   `POST /deliverable-plans`
-   `GET /deliverable-plans/:planId`
-   `PATCH /deliverable-plans/:planId`
-   `GET /deliverable-plans/:planId/progress`

Progress response:

``` json
{
  "periodStart": "2026-12-01",
  "periodEnd": "2026-12-31",
  "items": [
    {
      "contentType": "REEL",
      "target": 8,
      "delivered": 5,
      "remaining": 3,
      "completionPercent": 62.5
    }
  ]
}
```

## 9. Finance

-   `GET /invoices`
-   `POST /invoices`
-   `GET /invoices/:invoiceId`
-   `PATCH /invoices/:invoiceId` --- draft-only changes unless finance
    override.
-   `POST /invoices/:invoiceId/issue`
-   `POST /invoices/:invoiceId/payments`
-   `GET /expenses`
-   `POST /expenses`
-   `GET /expenses/:expenseId`
-   `PATCH /expenses/:expenseId`
-   `GET /finance/summary`
-   `GET /finance/reports/cashflow`

Payment example:

``` json
{
  "amountPaise": 1000000,
  "currency": "INR",
  "paidAt": "2026-12-18T09:00:00.000Z",
  "method": "UPI",
  "transactionReference": "UPI-REFERENCE",
  "idempotencyKey": "client-generated-unique-key"
}
```

Payment endpoint must: verify invoice access and state; validate currency and amount; prevent duplicate idempotency keys; and use a Firestore transaction to create the payment, update `paidPaise`/`outstandingPaise`/status on the invoice, and append an audit event. Do not call external services inside the transaction. The transaction callback must be retry-safe.

## 10. Communications

-   `GET /communications`
-   `POST /communications`
-   `GET /communications/:communicationId`
-   `PATCH /communications/:communicationId`
-   `POST /communications/:communicationId/resolve`

## 11. Dashboard and reports

-   `GET /dashboard/summary?from=&to=&brandId=`
-   `GET /dashboard/attention`
-   `GET /reports/deliverables`
-   `GET /reports/content-performance`
-   `GET /reports/team-workload`
-   `GET /reports/receivables`
-   `GET /reports/expenses`

All reports must apply the same permissions and business definitions as
the underlying records.

## 12. File endpoints

-   `POST /files/upload-url` --- request a presigned upload URL.
-   `POST /files/complete` --- finalize metadata after upload.
-   `GET /files/:fileId/download-url` --- issue short-lived signed
    download URL.
-   `DELETE /files/:fileId` --- soft-delete metadata where allowed.

Never accept arbitrary storage keys from untrusted clients.

## 13. HTTP status codes

-   200: successful read/update.
-   201: created.
-   204: successful no-content operation.
-   400: malformed request.
-   401: unauthenticated.
-   403: authenticated but forbidden.
-   404: missing or not visible to caller.
-   409: state conflict / duplicate / stale version.
-   422: validation or business-rule failure.
-   429: rate limit.
-   500: unexpected server failure.

## 14. API security

-   Rate-limit authentication, invitation, and upload URL endpoints.
-   Enforce CSRF protection where cookie-based sessions require it.
-   Validate file type and size.
-   Never expose private finance or asset URLs permanently.
-   Avoid leaking whether a restricted record exists; use consistent
    not-found behavior where appropriate.
-   Log request correlation IDs, not secrets or full sensitive payloads.
