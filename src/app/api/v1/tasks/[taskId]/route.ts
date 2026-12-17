import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateTaskSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { MemberDoc, ProductionTaskDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { taskId } = await context.params;
    const snap = await orgSubDoc("productionTasks", taskId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Task not found.");
    }

    const task = snap.data() as ProductionTaskDoc;
    if (task.assigneeId !== ctx.uid) {
      assertPermission(ctx.member, "tasks", "read", task.brandId);
    }

    return ok(task);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { taskId } = await context.params;
    const input = updateTaskSchema.parse(await req.json());
    const ref = orgSubDoc("productionTasks", taskId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Task not found.");
      }

      const existing = snap.data() as ProductionTaskDoc;
      if (existing.assigneeId !== ctx.uid) {
        assertPermission(ctx.member, "tasks", "update", existing.brandId);
      } else {
        assertPermission(ctx.member, "tasks", "update", existing.brandId);
      }

      let nextAssigneeId = existing.assigneeId;
      let nextAssigneeName = existing.assigneeName;
      if (input.assigneeId === null) {
        nextAssigneeId = undefined;
        nextAssigneeName = undefined;
      } else if (input.assigneeId && input.assigneeId !== existing.assigneeId) {
        const mSnap = await tx.get(orgSubDoc("members", input.assigneeId, ctx.orgId));
        if (!mSnap.exists) {
          throw new AppError(422, "VALIDATION_ERROR", "Assigned user not found.");
        }
        nextAssigneeId = input.assigneeId;
        nextAssigneeName = (mSnap.data() as MemberDoc).displayName;
      }

      const nextStatus = input.status ?? existing.status;
      const nowIso = new Date().toISOString();

      const next: ProductionTaskDoc = {
        ...existing,
        title: input.title ?? existing.title,
        description: input.description ?? existing.description,
        taskType: input.taskType ?? existing.taskType,
        status: nextStatus,
        priority: input.priority ?? existing.priority,
        updatedAt: nowIso,
      };

      if (nextAssigneeId) {
        next.assigneeId = nextAssigneeId;
        next.assigneeName = nextAssigneeName;
      } else {
        delete next.assigneeId;
        delete next.assigneeName;
      }

      if (nextStatus === "BLOCKED") {
        const reason = input.blockerReason ?? existing.blockerReason;
        if (!reason?.trim()) {
          throw new AppError(422, "VALIDATION_ERROR", "Blocked tasks require a blockerReason.");
        }
        next.blockerReason = reason.trim();
      } else if (input.blockerReason === null || input.status) {
        delete next.blockerReason;
      }

      if (nextStatus === "COMPLETED") {
        next.completedAt = existing.completedAt ?? nowIso;
        next.completedById = existing.completedById ?? ctx.uid;
      } else if (input.status) {
        delete next.completedAt;
        delete next.completedById;
      }

      if (input.startDate === null) delete next.startDate;
      else if (input.startDate) next.startDate = input.startDate;

      if (input.dueAt === null) delete next.dueAt;
      else if (input.dueAt) next.dueAt = input.dueAt;

      if (input.estimatedMinutes === null) delete next.estimatedMinutes;
      else if (input.estimatedMinutes !== undefined) next.estimatedMinutes = input.estimatedMinutes;

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "productionTask",
        entityId: taskId,
        action: nextStatus !== existing.status ? "TASK_STATUS_CHANGED" : "TASK_UPDATED",
        before: { status: existing.status, assigneeId: existing.assigneeId ?? null },
        after: { status: next.status, assigneeId: next.assigneeId ?? null },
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
