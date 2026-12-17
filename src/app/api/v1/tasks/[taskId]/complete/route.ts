import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { ProductionTaskDoc } from "@/types/domain";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { taskId } = await context.params;
    const ref = orgSubDoc("productionTasks", taskId, ctx.orgId);

    const completed = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Task not found.");
      }

      const existing = snap.data() as ProductionTaskDoc;
      assertPermission(ctx.member, "tasks", "update", existing.brandId);

      if (existing.status === "COMPLETED") {
        return existing;
      }

      const nowIso = new Date().toISOString();
      const next: ProductionTaskDoc = {
        ...existing,
        status: "COMPLETED",
        completedAt: nowIso,
        completedById: ctx.uid,
        updatedAt: nowIso,
      };
      delete next.blockerReason;

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "productionTask",
        entityId: taskId,
        action: "TASK_COMPLETED",
        before: { status: existing.status },
        after: { status: "COMPLETED", completedAt: nowIso },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(completed);
  } catch (err) {
    return handleApiError(err);
  }
}
