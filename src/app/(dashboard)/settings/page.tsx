import { PageHeader } from "@/components/layout/PageHeader";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import type { OrganizationDoc } from "@/types/domain";

export default async function SettingsPage() {
  const ctx = await requireSession();
  assertPermission(ctx.member, "settings", "read");

  let settings: OrganizationDoc | null = null;
  try {
    const snap = await orgSubDoc("settings", "general", ctx.orgId).get();
    settings = snap.exists ? (snap.data() as OrganizationDoc) : null;
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <div>
      <PageHeader
        title="Organization Settings"
        description="Workspace defaults for The Creative Unit (timezone, currency, deliverable counting)."
      />
      <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-[var(--text-muted)]">Organization Name</dt>
            <dd className="mt-1 text-sm font-medium">{settings?.name ?? "The Creative Unit"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--text-muted)]">Timezone</dt>
            <dd className="mt-1 text-sm font-medium">{settings?.timezone ?? "Asia/Kolkata"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--text-muted)]">Default Currency</dt>
            <dd className="mt-1 text-sm font-medium">{settings?.defaultCurrency ?? "INR"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--text-muted)]">
              Deliverable Counting Rule
            </dt>
            <dd className="mt-1 text-sm font-medium">
              {settings?.deliverableCountingRule ?? "CREATIVE"}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
