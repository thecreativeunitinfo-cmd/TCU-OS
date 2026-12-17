import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateDeliverablePlanSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { DeliverablePlanDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ planId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { planId } = await context.params;
    const snap = await orgSubDoc("deliverablePlans", planId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Deliverable plan not found.");
    }

    const plan = snap.data() as DeliverablePlanDoc;
    assertPermission(ctx.member, "deliverablePlans", "read", plan.brandId);
    return ok(plan);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ planId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { planId } = await context.params;
    const input = updateDeliverablePlanSchema.parse(await req.json());
    const ref = orgSubDoc("deliverablePlans", planId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Deliverable plan not found.");
      }

      const existing = snap.data() as DeliverablePlanDoc;
      assertPermission(ctx.member, "deliverablePlans", "update", existing.brandId);

      const next: DeliverablePlanDoc = {
        ...existing,
        status: input.status ?? existing.status,
        targets: input.targets ?? existing.targets,
        notes: input.notes ?? existing.notes,
        updatedAt: new Date().toISOString(),
      };

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "deliverablePlan",
        entityId: planId,
        action: "DELIVERABLE_PLAN_UPDATED",
        before: { status: existing.status, targets: existing.targets },
        after: { status: next.status, targets: next.targets },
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
