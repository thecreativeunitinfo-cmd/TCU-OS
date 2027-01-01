import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ roleId: string }> },
) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "delete");

    const { roleId } = await context.params;
    const ref = orgSubDoc("customRoles", roleId, ctx.orgId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Custom role not found.");
    }

    await ref.delete();

    try {
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "customRole",
        entityId: roleId,
        action: "CUSTOM_ROLE_DELETED",
        orgId: ctx.orgId,
      });
    } catch (err) {
      console.warn("Non-fatal audit log error on custom role deletion:", err);
    }

    return ok({ id: roleId, deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
