import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import {
  buildContentPerformanceRows,
  buildDeliverablesReportRows,
  type ContentPerformanceRow,
  type DeliverableReportRow,
} from "@/features/reports/services/reporting";
import { computeTeamWorkload, type MemberWorkloadRow } from "@/features/tasks/services/task-workload";
import type {
  BrandDoc,
  ContentItemDoc,
  DeliverablePlanDoc,
  MemberDoc,
  ProductionTaskDoc,
  PublicationDoc,
} from "@/types/domain";

const ReportsWorkspaceClient = nextDynamic(
  () =>
    import("@/features/reports/components/ReportsWorkspaceClient").then(
      (m) => m.ReportsWorkspaceClient,
    ),
  { loading: () => <WorkspaceListSkeleton kpis={4} /> },
);

export default async function ReportsPage() {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "reports", "read");
  const defaultPeriodKey = getTodayIsoDate().slice(0, 7);

  let brands: BrandDoc[] = [];
  let deliverablesRows: DeliverableReportRow[] = [];
  let performanceRows: ContentPerformanceRow[] = [];
  let workloadRows: MemberWorkloadRow[] = [];

  try {
    const [brandSnap, planSnap, contentSnap, pubSnap, taskSnap, memberSnap] = await Promise.all([
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      orgCollection("deliverablePlans", ctx.orgId).get(),
      orgCollection("contentItems", ctx.orgId).get(),
      orgCollection("publications", ctx.orgId).get(),
      orgCollection("productionTasks", ctx.orgId).get(),
      orgCollection("members", ctx.orgId).get(),
    ]);

    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    let plans = planSnap.docs.map((d) => d.data() as DeliverablePlanDoc);
    let contentItems = contentSnap.docs.map((d) => d.data() as ContentItemDoc);
    let publications = pubSnap.docs.map((d) => d.data() as PublicationDoc);
    let tasks = taskSnap.docs.map((d) => d.data() as ProductionTaskDoc);
    const members = memberSnap.docs.map((d) => d.data() as MemberDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      brands = brands.filter((b) => allowed.has(b.id));
      plans = plans.filter((p) => allowed.has(p.brandId));
      contentItems = contentItems.filter((c) => allowed.has(c.brandId));
      publications = publications.filter((p) => allowed.has(p.brandId));
      tasks = tasks.filter(
        (t) => t.assigneeId === ctx.uid || (t.brandId ? allowed.has(t.brandId) : false),
      );
    }

    deliverablesRows = buildDeliverablesReportRows({
      brands,
      plans,
      contentItems,
      publications,
    });
    performanceRows = buildContentPerformanceRows({ brands, publications });
    workloadRows = computeTeamWorkload({ members, tasks });
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <ReportsWorkspaceClient
      brands={brands}
      defaultPeriodKey={defaultPeriodKey}
      deliverablesRows={deliverablesRows}
      performanceRows={performanceRows}
      workloadRows={workloadRows}
    />
  );
}
