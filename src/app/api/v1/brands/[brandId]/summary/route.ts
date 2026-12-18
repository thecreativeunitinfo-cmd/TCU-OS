import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api/response";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { calculateDeliverableProgress } from "@/features/brands/services/deliverables";
import type {
  BrandContactDoc,
  ContentItemDoc,
  DeliverablePlanDoc,
  PublicationDoc,
} from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "read", brandId);

    const brand = await requireBrandInOrg(brandId, ctx.orgId);

    const [contentSnap, plansSnap, pubsSnap, contactsSnap] = await Promise.all([
      orgCollection("contentItems", ctx.orgId).where("brandId", "==", brandId).get(),
      orgCollection("deliverablePlans", ctx.orgId).where("brandId", "==", brandId).get(),
      orgCollection("publications", ctx.orgId).where("brandId", "==", brandId).get(),
      orgCollection("brandContacts", ctx.orgId).where("brandId", "==", brandId).get(),
    ]);

    const contentItems = contentSnap.docs
      .map((d) => d.data() as ContentItemDoc)
      .filter((c) => !c.archivedAt);
    const plans = plansSnap.docs
      .map((d) => d.data() as DeliverablePlanDoc)
      .sort((a, b) => b.periodStart.localeCompare(a.periodStart));
    const publications = pubsSnap.docs.map((d) => d.data() as PublicationDoc);
    const contacts = contactsSnap.docs.map((d) => d.data() as BrandContactDoc);

    const statusCounts: Record<string, number> = {};
    for (const item of contentItems) {
      statusCounts[item.workflowStatus] = (statusCounts[item.workflowStatus] ?? 0) + 1;
    }

    const activePlan = plans.find((p) => p.status === "ACTIVE") ?? plans[0] ?? null;
    const deliverableProgress = activePlan
      ? calculateDeliverableProgress({
          plan: activePlan,
          contentItems,
          publications,
          referenceDateIso: getTodayIsoDate(),
        })
      : null;

    return ok({
      brand,
      primaryContact: contacts.find((c) => c.isPrimary) ?? contacts[0] ?? null,
      contentTotal: contentItems.length,
      statusCounts,
      activePlan,
      deliverableProgress,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
