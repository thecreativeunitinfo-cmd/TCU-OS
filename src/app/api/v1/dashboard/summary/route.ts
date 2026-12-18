import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api/response";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import { reconcileDashboardReadModels } from "@/server/services/dashboard-reconcile";
import { computeAgencyAndBrandStats } from "@/server/services/dashboard-summary";
import type {
  ApprovalDoc,
  BrandDoc,
  CommunicationDoc,
  ContentItemDoc,
  ProductionTaskDoc,
  PublicationDoc,
  ShootDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const sp = req.nextUrl.searchParams;
    const periodKey = sp.get("period") ?? getTodayIsoDate().slice(0, 7);
    const brandId = sp.get("brandId") ?? undefined;

    const [brandSnap, contentSnap, shootSnap, taskSnap, approvalSnap, pubSnap, commSnap] =
      await Promise.all([
        orgCollection("brands", ctx.orgId).get(),
        orgCollection("contentItems", ctx.orgId).get(),
        orgCollection("shoots", ctx.orgId).get(),
        orgCollection("productionTasks", ctx.orgId).get(),
        orgCollection("approvals", ctx.orgId).get(),
        orgCollection("publications", ctx.orgId).get(),
        orgCollection("communications", ctx.orgId).get(),
      ]);

    const filterBrand = (id?: string) => {
      if (brandId && id !== brandId) return false;
      return canAccessRecord(ctx.member, "brands", "read", id);
    };

    const brands = brandSnap.docs
      .map((d) => d.data() as BrandDoc)
      .filter((b) => filterBrand(b.id));
    const contentItems = contentSnap.docs
      .map((d) => d.data() as ContentItemDoc)
      .filter((c) => filterBrand(c.brandId));
    const shoots = shootSnap.docs
      .map((d) => d.data() as ShootDoc)
      .filter((s) => filterBrand(s.brandId));
    const tasks = taskSnap.docs
      .map((d) => d.data() as ProductionTaskDoc)
      .filter((t) => t.assigneeId === ctx.uid || (t.brandId ? filterBrand(t.brandId) : true));
    const approvals = approvalSnap.docs
      .map((d) => d.data() as ApprovalDoc)
      .filter((a) => filterBrand(a.brandId));
    const publications = pubSnap.docs
      .map((d) => d.data() as PublicationDoc)
      .filter((p) => filterBrand(p.brandId));
    const communications = commSnap.docs
      .map((d) => d.data() as CommunicationDoc)
      .filter((c) => filterBrand(c.brandId));

    const summary = computeAgencyAndBrandStats({
      orgId: ctx.orgId,
      periodKey,
      brands,
      contentItems,
      shoots,
      tasks,
      approvals,
      publications,
      communications,
    });

    return ok(summary);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "reports", "read");

    const sp = req.nextUrl.searchParams;
    const periodKey = sp.get("period") ?? getTodayIsoDate().slice(0, 7);
    const result = await reconcileDashboardReadModels({ orgId: ctx.orgId, periodKey });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
