import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { calculateDeliverableProgress } from "@/features/brands/services/deliverables";
import type { ContentItemDoc, DeliverablePlanDoc, PublicationDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ planId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { planId } = await context.params;
    const planSnap = await orgSubDoc("deliverablePlans", planId, ctx.orgId).get();

    if (!planSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Deliverable plan not found.");
    }

    const plan = planSnap.data() as DeliverablePlanDoc;
    assertPermission(ctx.member, "deliverablePlans", "read", plan.brandId);

    const [contentSnap, pubsSnap] = await Promise.all([
      orgCollection("contentItems", ctx.orgId).where("brandId", "==", plan.brandId).get(),
      orgCollection("publications", ctx.orgId).where("brandId", "==", plan.brandId).get(),
    ]);

    const contentItems = contentSnap.docs.map((d) => d.data() as ContentItemDoc);
    const publications = pubsSnap.docs.map((d) => d.data() as PublicationDoc);

    const progress = calculateDeliverableProgress({
      plan,
      contentItems,
      publications,
      referenceDateIso: getTodayIsoDate(),
    });

    return ok(progress);
  } catch (err) {
    return handleApiError(err);
  }
}
