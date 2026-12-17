import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateOrganizationSettingsSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { OrganizationDoc } from "@/types/domain";

export async function GET() {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "settings", "read");

    const snap = await orgSubDoc("settings", "general", ctx.orgId).get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Organization settings have not been initialized.");
    }

    return ok(snap.data() as OrganizationDoc);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "settings", "update");

    const input = updateOrganizationSettingsSchema.parse(await req.json());
    const settingsRef = orgSubDoc("settings", "general", ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(settingsRef);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Organization settings not found.");
      }

      const existing = snap.data() as OrganizationDoc;
      const next: OrganizationDoc = {
        ...existing,
        ...input,
        updatedAt: new Date().toISOString(),
      };

      tx.set(settingsRef, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "settings",
        entityId: "general",
        action: "ORGANIZATION_SETTINGS_UPDATED",
        before: existing as unknown as Record<string, unknown>,
        after: next as unknown as Record<string, unknown>,
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
