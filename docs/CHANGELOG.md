# TCU-OS Changelog

## 2027-01-01

### RBAC & Access Control
- Added **`SUPERADMIN`** (`Founder & Owner (Superadmin)`) role with full unrestricted workspace permissions in `src/types/domain.ts` and `src/server/permissions/rbac.ts`.
- Enforced API-level protection so **only a Superadmin can appoint, assign, modify, or deactivate Admin roles** (`POST /api/v1/people/users`, `PATCH /api/v1/people/users/:userId`, `POST /api/v1/people/access-requests/:requestId`).
- Promoted **Shubham Toke** (`thecreativeunit.info@gmail.com`) to `SUPERADMIN` in live Firestore and Firebase Auth custom claims.

### Brands
- Renamed `Retainer` label to `Brand` / `Monthly Fee` in the UI (internal `"RETAINER"` enum preserved for compatibility).
- Added package tiers (`Starter`, `Growth`, `Premium`), advance payment tracking (`advanceReceived`, `advanceAmountPaise`), and monthly deliverable counts (`reelCount`, `postCarouselCount`, `storyCount`).
- Added instant local state updates when archiving or restoring a brand in `BrandDirectoryClient`.
- Added `.limit()` query caps on `/brands/[brandId]`.

### Finance
- Added `DELETE /api/v1/finance/invoices/:invoiceId` (transactional cascade delete of linked payments + `INVOICE_DELETED` audit event).
- Added `DELETE /api/v1/finance/expenses/:expenseId` (transactional delete + `EXPENSE_DELETED` audit event).
- Added **Delete** buttons to `FinanceWorkspaceClient` and `InvoiceDetailClient` with immediate client-side state updates and live KPI recomputation (no manual refresh needed).
- Changed the 6-card KPI row from `xl:grid-cols-6` to `sm:grid-cols-2 lg:grid-cols-3` to prevent currency crowding.

### Profile
- Redesigned `/account/profile` (`ProfileClient.tsx`) with a unified card, soft pastel gradient banner, circular avatar with camera upload + frosted **Add / Adjust / Remove** controls, inline `Edit Profile` toggle, icon-prefixed 2-column personal info grid, one-click copy email, and portal-based circular crop/resize modal.

### UI, Performance & Cleanup
- Added custom animated SVG launch loader (`public/brand/tcu-loader.svg` + `src/components/ui/LaunchSplash.tsx` mounted in `src/app/layout.tsx`) that plays its complete `2960ms` animation on every app launch and hard refresh (`F5` / `Ctrl+Shift+R`) before smoothly fading out to reveal the active page (never replays on internal `<Link>` navigation). Respects `prefers-reduced-motion`.
- Updated `TcuLoader.tsx` to use `/brand/tcu-loader.svg` with `350ms` display delay and calm slow-load hint (`5000ms`).
- Fixed modal backdrop blur trapping inside `<main>` by portaling `ModalDialog` to `document.body` (`z-[100]`) and changing `.animate-tcu-in` fill mode to `backwards`.
- Hardened shared layout components (`AppShell`, `PageHeader`, `KpiCard`, `DataTable`) with `min-w-0`, `truncate`, `break-words`, and `whitespace-nowrap` to prevent overflow when new items are added.
- Removed unused `brandkit/` scratch files and `public/brand/tcu-loader.html` preview file.
