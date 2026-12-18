import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createTaskSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { emitNotificationsSafe } from "@/features/notifications/services/notification-writer";
import {
  CURRENT_SCHEMA_VERSION,
  type ContentItemDoc,
  type MemberDoc,
  type ProductionTaskDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "tasks", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const assigneeId = sp.get("assigneeId");
    const status = sp.get("status");
    const overdue = sp.get("overdue") === "true";
    const unassigned = sp.get("unassigned") === "true";

    let query = orgCollection("productionTasks", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "tasks", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let tasks = snap.docs.map((d) => d.data() as ProductionTaskDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      tasks = tasks.filter(
        (t) => t.assigneeId === ctx.uid || (t.brandId ? allowed.has(t.brandId) : false),
      );
    }

    const nowMs = Date.now();
    tasks = tasks.filter((t) => {
      if (assigneeId && t.assigneeId !== assigneeId) return false;
      if (status && t.status !== status) return false;
      if (unassigned && Boolean(t.assigneeId)) return false;
      if (overdue) {
        if (t.status === "COMPLETED" || !t.dueAt) return false;
        if (Date.parse(t.dueAt) >= nowMs) return false;
      }
      return true;
    });

    tasks.sort((a, b) => {
      const da = a.dueAt ?? "9999-12-31T00:00:00.000Z";
      const db = b.dueAt ?? "9999-12-31T00:00:00.000Z";
      return da.localeCompare(db) || b.createdAt.localeCompare(a.createdAt);
    });

    return okList(tasks);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createTaskSchema.parse(await req.json());
    assertPermission(ctx.member, "tasks", "create", input.brandId);

    let brandName: string | undefined;
    if (input.brandId) {
      const brand = await requireBrandInOrg(input.brandId, ctx.orgId);
      brandName = brand.name;
    }

    let contentTitle: string | undefined;
    if (input.contentId) {
      const contentSnap = await orgSubDoc("contentItems", input.contentId, ctx.orgId).get();
      if (!contentSnap.exists) {
        throw new AppError(422, "VALIDATION_ERROR", "Linked content item not found.");
      }
      contentTitle = (contentSnap.data() as ContentItemDoc).title;
    }

    let assigneeName: string | undefined;
    if (input.assigneeId) {
      const memberSnap = await orgSubDoc("members", input.assigneeId, ctx.orgId).get();
      if (!memberSnap.exists) {
        throw new AppError(422, "VALIDATION_ERROR", "Assigned user is not an organization member.");
      }
      assigneeName = (memberSnap.data() as MemberDoc).displayName;
    }

    const ref = orgCollection("productionTasks", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const task: ProductionTaskDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      ...(input.brandId ? { brandId: input.brandId, brandName } : {}),
      ...(input.contentId ? { contentId: input.contentId, contentTitle } : {}),
      ...(input.shootId ? { shootId: input.shootId } : {}),
      title: input.title,
      description: input.description,
      taskType: input.taskType,
      ...(input.assigneeId ? { assigneeId: input.assigneeId, assigneeName } : {}),
      createdById: ctx.uid,
      status: input.status,
      ...(input.blockerReason ? { blockerReason: input.blockerReason } : {}),
      priority: input.priority,
      ...(input.startDate ? { startDate: input.startDate } : {}),
      ...(input.dueAt ? { dueAt: input.dueAt } : {}),
      ...(input.status === "COMPLETED" ? { completedAt: nowIso, completedById: ctx.uid } : {}),
      ...(input.estimatedMinutes !== undefined ? { estimatedMinutes: input.estimatedMinutes } : {}),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, task);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "productionTask",
        entityId: task.id,
        action: "TASK_CREATED",
        after: {
          title: task.title,
          brandId: task.brandId ?? null,
          assigneeId: task.assigneeId ?? null,
          status: task.status,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    if (task.assigneeId && task.assigneeId !== ctx.uid) {
      await emitNotificationsSafe(
        [
          {
            userId: task.assigneeId,
            type: "TASK_ASSIGNED",
            title: "New Task Assigned",
            message: `${task.brandName ? `${task.brandName}: ` : ""}${task.title}`,
            entityType: "productionTask",
            entityId: task.id,
            brandId: task.brandId,
            brandName: task.brandName,
            linkHref: "/tasks",
            dedupeKey: `task_assigned_${task.id}_${task.assigneeId}`,
          },
        ],
        ctx.orgId,
      );
    }

    return ok(task, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
