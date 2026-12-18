import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import {
  buildContentPerformanceRows,
  buildDeliverablesReportRows,
} from "@/features/reports/services/reporting";
import { computeTeamWorkload } from "@/features/tasks/services/task-workload";
import type {
  BrandDoc,
  ContentItemDoc,
  DeliverablePlanDoc,
  MemberDoc,
  Platform,
  ProductionTaskDoc,
  PublicationDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const sp = req.nextUrl.searchParams;
    const type = sp.get("type") ?? "deliverables";
    const brandId = sp.get("brandId") || undefined;
    const periodKey = sp.get("period") || getTodayIsoDate().slice(0, 7);
    const platform = (sp.get("platform") as Platform | null) || undefined;
    const fromIso = sp.get("from") || undefined;
    const toIso = sp.get("to") || undefined;

    const scope = assertPermission(ctx.member, "reports", "read", brandId);
    const allowedBrands = new Set(ctx.member.assignedBrandIds);

    const [brandSnap, planSnap, contentSnap, pubSnap, taskSnap, memberSnap] = await Promise.all([
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      orgCollection("deliverablePlans", ctx.orgId).get(),
      orgCollection("contentItems", ctx.orgId).get(),
      orgCollection("publications", ctx.orgId).get(),
      orgCollection("productionTasks", ctx.orgId).get(),
      orgCollection("members", ctx.orgId).get(),
    ]);

    let brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    let plans = planSnap.docs.map((d) => d.data() as DeliverablePlanDoc);
    let contentItems = contentSnap.docs.map((d) => d.data() as ContentItemDoc);
    let publications = pubSnap.docs.map((d) => d.data() as PublicationDoc);
    let tasks = taskSnap.docs.map((d) => d.data() as ProductionTaskDoc);
    const members = memberSnap.docs.map((d) => d.data() as MemberDoc);

    if (scope === "assigned") {
      brands = brands.filter((b) => allowedBrands.has(b.id));
      plans = plans.filter((p) => allowedBrands.has(p.brandId));
      contentItems = contentItems.filter((c) => allowedBrands.has(c.brandId));
      publications = publications.filter((p) => allowedBrands.has(p.brandId));
      tasks = tasks.filter(
        (t) => t.assigneeId === ctx.uid || (t.brandId ? allowedBrands.has(t.brandId) : false),
      );
    }

    if (type === "deliverables") {
      const rows = buildDeliverablesReportRows({
        brands,
        plans,
        contentItems,
        publications,
        brandId,
        periodKey,
      });
      return ok({ type, periodKey, rows });
    }

    if (type === "content-performance") {
      const rows = buildContentPerformanceRows({
        brands,
        publications,
        brandId,
        platform,
        fromIso,
        toIso,
      });
      return ok({ type, rows });
    }

    if (type === "team-workload") {
      const filteredTasks = brandId ? tasks.filter((t) => t.brandId === brandId) : tasks;
      const rows = computeTeamWorkload({ members, tasks: filteredTasks });
      return ok({ type, rows });
    }

    throw new AppError(422, "VALIDATION_ERROR", `Unsupported report type: ${type}`);
  } catch (err) {
    return handleApiError(err);
  }
}
