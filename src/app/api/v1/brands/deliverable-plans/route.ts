import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createDeliverablePlanSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { CURRENT_SCHEMA_VERSION, type DeliverablePlanDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "deliverablePlans", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const period = sp.get("period"); // YYYY-MM

    let query = orgCollection("deliverablePlans", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "deliverablePlans", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let plans = snap.docs.map((d) => d.data() as DeliverablePlanDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      plans = plans.filter((p) => allowed.has(p.brandId));
    }

    if (period) {
      plans = plans.filter(
        (p) => p.periodStart.startsWith(period) || p.periodEnd.startsWith(period),
      );
    }

    plans.sort((a, b) => b.periodStart.localeCompare(a.periodStart));
    return okList(plans);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createDeliverablePlanSchema.parse(await req.json());
    assertPermission(ctx.member, "deliverablePlans", "create", input.brandId);

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);

    const existingSnap = await orgCollection("deliverablePlans", ctx.orgId)
      .where("brandId", "==", input.brandId)
      .get();

    const overlapping = existingSnap.docs
      .map((d) => d.data() as DeliverablePlanDoc)
      .find(
        (p) =>
          p.status !== "CLOSED" &&
          p.periodStart <= input.periodEnd &&
          p.periodEnd >= input.periodStart,
      );

    if (overlapping && input.status === "ACTIVE") {
      throw new AppError(
        409,
        "CONFLICT",
        `An active or draft plan (${overlapping.periodStart} to ${overlapping.periodEnd}) already overlaps this period.`,
      );
    }

    const ref = orgCollection("deliverablePlans", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const plan: DeliverablePlanDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      brandId: brand.id,
      brandName: brand.name,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      status: input.status,
      targets: input.targets,
      notes: input.notes,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, plan);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "deliverablePlan",
        entityId: plan.id,
        action: "DELIVERABLE_PLAN_CREATED",
        after: {
          brandId: plan.brandId,
          periodStart: plan.periodStart,
          periodEnd: plan.periodEnd,
          targets: plan.targets,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(plan, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
