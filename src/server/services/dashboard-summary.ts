import {
  CURRENT_SCHEMA_VERSION,
  type ApprovalDoc,
  type BrandDoc,
  type CommunicationDoc,
  type ContentItemDoc,
  type DashboardSummaryDoc,
  type MonthlyBrandStatDoc,
  type ProductionTaskDoc,
  type PublicationDoc,
  type ShootDoc,
} from "@/types/domain";

export function computeAgencyAndBrandStats(params: {
  orgId: string;
  periodKey: string; // YYYY-MM
  brands: BrandDoc[];
  contentItems: ContentItemDoc[];
  shoots: ShootDoc[];
  tasks: ProductionTaskDoc[];
  approvals: ApprovalDoc[];
  publications: PublicationDoc[];
  communications: CommunicationDoc[];
  now?: Date;
}): {
  agencySummary: DashboardSummaryDoc;
  brandStats: MonthlyBrandStatDoc[];
} {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const monthStartIso = `${params.periodKey}-01T00:00:00.000Z`;
  const nextMonthDate = new Date(`${params.periodKey}-01T00:00:00.000Z`);
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const monthEndExclusiveIso = nextMonthDate.toISOString();

  const nonArchivedBrands = params.brands.filter((b) => !b.archivedAt && b.status !== "ARCHIVED");
  const activeBrands = nonArchivedBrands.filter((b) => b.status === "ACTIVE").length;

  const activeContent = params.contentItems.filter(
    (c) => !c.archivedAt && c.workflowStatus !== "CANCELLED",
  );
  const inProductionCount = activeContent.filter((c) => c.workflowStatus === "IN_PRODUCTION").length;
  const pendingApprovalsCount = params.approvals.filter((a) => a.status === "PENDING").length;

  const scheduledPublicationsCount = params.publications.filter(
    (p) => p.status === "SCHEDULED",
  ).length;
  const publishedThisPeriodCount = params.publications.filter(
    (p) =>
      p.status === "PUBLISHED" &&
      Boolean(p.publishedAt) &&
      (p.publishedAt as string) >= monthStartIso &&
      (p.publishedAt as string) < monthEndExclusiveIso,
  ).length;

  const upcomingShootsCount = params.shoots.filter(
    (s) =>
      s.status !== "CANCELLED" &&
      s.status !== "COMPLETED" &&
      Date.parse(s.endsAt) >= nowMs,
  ).length;

  const overdueTasksCount = params.tasks.filter(
    (t) =>
      t.status !== "COMPLETED" &&
      Boolean(t.dueAt) &&
      Date.parse(t.dueAt as string) < nowMs,
  ).length;

  const overdueFollowUpsCount = params.communications.filter(
    (c) =>
      c.status !== "RESOLVED" &&
      Boolean(c.followUpAt) &&
      Date.parse(c.followUpAt as string) < nowMs,
  ).length;

  const agencySummary: DashboardSummaryDoc = {
    id: `agency-${params.periodKey}`,
    organizationId: params.orgId,
    periodKey: params.periodKey,
    activeBrands,
    totalBrands: nonArchivedBrands.length,
    inProductionCount,
    pendingApprovalsCount,
    scheduledPublicationsCount,
    publishedThisPeriodCount,
    upcomingShootsCount,
    overdueTasksCount,
    overdueFollowUpsCount,
    generatedAt: nowIso,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };

  const brandStats: MonthlyBrandStatDoc[] = nonArchivedBrands.map((brand) => {
    const brandPubs = params.publications.filter((p) => p.brandId === brand.id);
    const periodPublished = brandPubs.filter(
      (p) =>
        p.status === "PUBLISHED" &&
        Boolean(p.publishedAt) &&
        (p.publishedAt as string) >= monthStartIso &&
        (p.publishedAt as string) < monthEndExclusiveIso,
    );

    const totalReach = periodPublished.reduce((sum, p) => sum + (p.latestMetrics?.reach ?? 0), 0);
    const totalViews = periodPublished.reduce((sum, p) => sum + (p.latestMetrics?.views ?? 0), 0);

    return {
      id: `${brand.id}-${params.periodKey}`,
      organizationId: params.orgId,
      brandId: brand.id,
      brandName: brand.name,
      periodKey: params.periodKey,
      publishedCount: periodPublished.length,
      scheduledCount: brandPubs.filter((p) => p.status === "SCHEDULED").length,
      totalReach,
      totalViews,
      openTasksCount: params.tasks.filter(
        (t) => t.brandId === brand.id && t.status !== "COMPLETED",
      ).length,
      pendingApprovalsCount: params.approvals.filter(
        (a) => a.brandId === brand.id && a.status === "PENDING",
      ).length,
      openFollowUpsCount: params.communications.filter(
        (c) => c.brandId === brand.id && c.status !== "RESOLVED",
      ).length,
      generatedAt: nowIso,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
  });

  return { agencySummary, brandStats };
}
