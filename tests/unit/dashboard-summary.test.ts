import { describe, expect, it } from "vitest";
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

describe("computeAgencyAndBrandStats", () => {
  it("reconciles agency and per-brand KPI counts accurately", () => {
    const now = new Date("2026-12-18T10:00:00.000Z");

    const brands: BrandDoc[] = [
      {
        id: "BR01",
        organizationId: "tcu",
        brandCode: "BR01",
        name: "Brand One",
        status: "ACTIVE",
        monthlyFeePaise: 3000000,
        currency: "INR",
        schemaVersion: 1,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "BR02",
        organizationId: "tcu",
        brandCode: "BR02",
        name: "Archived Brand",
        status: "ARCHIVED",
        archivedAt: "2026-12-02T00:00:00.000Z",
        monthlyFeePaise: 0,
        currency: "INR",
        schemaVersion: 1,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
    ];

    const contentItems: ContentItemDoc[] = [
      {
        id: "c1",
        organizationId: "tcu",
        brandId: "BR01",
        brandName: "Brand One",
        contentCode: "C-1",
        title: "Reel 1",
        contentType: "REEL",
        platforms: ["INSTAGRAM"],
        brief: "",
        referenceUrls: [],
        priority: "HIGH",
        workflowStatus: "IN_PRODUCTION",
        schemaVersion: 1,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ];

    const shoots: ShootDoc[] = [
      {
        id: "s1",
        organizationId: "tcu",
        brandId: "BR01",
        brandName: "Brand One",
        title: "Shoot 1",
        shootType: "PRODUCT",
        startsAt: "2026-12-20T09:00:00.000Z",
        endsAt: "2026-12-20T12:00:00.000Z",
        timezone: "Asia/Kolkata",
        location: "Studio",
        status: "SCHEDULED",
        shotList: [],
        props: [],
        crew: [],
        contentIds: [],
        createdById: "owner",
        schemaVersion: 1,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ];

    const tasks: ProductionTaskDoc[] = [
      {
        id: "t1",
        organizationId: "tcu",
        brandId: "BR01",
        title: "Overdue Task",
        description: "",
        taskType: "EDITING",
        createdById: "owner",
        status: "IN_PROGRESS",
        priority: "HIGH",
        dueAt: "2026-12-17T10:00:00.000Z",
        schemaVersion: 1,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ];

    const approvals: ApprovalDoc[] = [
      {
        id: "a1",
        organizationId: "tcu",
        brandId: "BR01",
        brandName: "Brand One",
        contentId: "c1",
        contentTitle: "Reel 1",
        reviewType: "INTERNAL",
        status: "PENDING",
        submittedById: "u1",
        submittedAt: "2026-12-17T08:00:00.000Z",
        revisionNumber: 1,
        schemaVersion: 1,
        createdAt: "2026-12-17T08:00:00.000Z",
        updatedAt: "2026-12-17T08:00:00.000Z",
      },
    ];

    const publications: PublicationDoc[] = [
      {
        id: "p1",
        organizationId: "tcu",
        brandId: "BR01",
        brandName: "Brand One",
        contentId: "c1",
        contentTitle: "Reel 1",
        platform: "INSTAGRAM",
        status: "PUBLISHED",
        publishedAt: "2026-12-15T12:00:00.000Z",
        postUrl: "https://instagram.com/reel/1",
        latestMetrics: { capturedAt: "2026-12-16T00:00:00.000Z", reach: 4200, views: 6100 },
        schemaVersion: 1,
        createdAt: "2026-12-14T00:00:00.000Z",
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
      {
        id: "p2",
        organizationId: "tcu",
        brandId: "BR01",
        brandName: "Brand One",
        contentId: "c1",
        contentTitle: "Reel 1 YT",
        platform: "YOUTUBE",
        status: "SCHEDULED",
        scheduledAt: "2026-12-21T12:00:00.000Z",
        schemaVersion: 1,
        createdAt: "2026-12-14T00:00:00.000Z",
        updatedAt: "2026-12-14T00:00:00.000Z",
      },
    ];

    const communications: CommunicationDoc[] = [
      {
        id: "cm1",
        organizationId: "tcu",
        brandId: "BR01",
        brandName: "Brand One",
        occurredAt: "2026-12-16T10:00:00.000Z",
        channel: "WHATSAPP",
        summary: "Sent edit grid",
        pendingFrom: "CLIENT",
        followUpAt: "2026-12-17T10:00:00.000Z",
        status: "FOLLOW_UP",
        createdById: "owner",
        schemaVersion: 1,
        createdAt: "2026-12-16T10:00:00.000Z",
        updatedAt: "2026-12-16T10:00:00.000Z",
      },
    ];

    const { agencySummary, brandStats } = computeAgencyAndBrandStats({
      orgId: "tcu",
      periodKey: "2026-12",
      brands,
      contentItems,
      shoots,
      tasks,
      approvals,
      publications,
      communications,
      now,
    });

    expect(agencySummary).toMatchObject({
      activeBrands: 1,
      totalBrands: 1,
      inProductionCount: 1,
      pendingApprovalsCount: 1,
      scheduledPublicationsCount: 1,
      publishedThisPeriodCount: 1,
      upcomingShootsCount: 1,
      overdueTasksCount: 1,
      overdueFollowUpsCount: 1,
    });

    expect(brandStats).toHaveLength(1);
    expect(brandStats[0]).toMatchObject({
      brandId: "BR01",
      publishedCount: 1,
      scheduledCount: 1,
      totalReach: 4200,
      totalViews: 6100,
      openTasksCount: 1,
      pendingApprovalsCount: 1,
      openFollowUpsCount: 1,
    });
  });
});
