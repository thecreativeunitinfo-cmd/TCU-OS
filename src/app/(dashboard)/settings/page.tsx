import { SettingsFormClient } from "@/components/features/settings/SettingsFormClient";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { OrganizationDoc } from "@/types/domain";

export default async function SettingsPage() {
  const ctx = await requireSession();
  assertPermission(ctx.member, "settings", "read");
  const canEdit = canAccessRecord(ctx.member, "settings", "update");

  let settings: OrganizationDoc | null = null;
  try {
    const snap = await orgSubDoc("settings", "general", ctx.orgId).get();
    settings = snap.exists ? (snap.data() as OrganizationDoc) : null;
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return <SettingsFormClient initialSettings={settings} canEdit={canEdit} />;
}
