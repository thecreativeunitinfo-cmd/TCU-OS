import { describe, expect, it } from "vitest";
import {
  buildContentPerformanceRows,
  buildDeliverablesReportRows,
  formatCsvReport,
} from "@/features/reports/services/reporting";
import type { BrandDoc, ContentItemDoc, DeliverablePlanDoc, PublicationDoc } from "@/types/domain";

const BRAND: BrandDoc = {
  id: "BR01",
  organizationId: "tcu",
  brandCode: "BR01",
  name: "Acme Foods",
  status: "ACTIVE",
  monthlyFeePaise: 4500000,
  currency: "INR",
  schemaVersion: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("reporting service", () => {
  it("reconciles deliverable report rows per brand & content type", () => {
    const plan: DeliverablePlanDoc = {
      id: "plan-1",
      organizationId: "tcu",
      brandId: "BR01",
      brandName: "Acme Foods",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
      status: "ACTIVE",
      targets: {
        REEL: { targetCount: 4, countingRule: "CREATIVE" },
      },
      schemaVersion: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const content: ContentItemDoc = {
      id: "c1",
      organizationId: "tcu",
      brandId: "BR01",
      brandName: "Acme Foods",
      contentCode: "C-01",
      title: "Launch Reel",
      contentType: "REEL",
      platforms: ["INSTAGRAM"],
      brief: "",
      referenceUrls: [],
      priority: "HIGH",
      workflowStatus: "PUBLISHED",
      targetPublishDate: "2026-12-10",
      schemaVersion: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-10T00:00:00.000Z",
    };

    const pub: PublicationDoc = {
      id: "p1",
      organizationId: "tcu",
      brandId: "BR01",
      brandName: "Acme Foods",
      contentId: "c1",
      contentTitle: "Launch Reel",
      platform: "INSTAGRAM",
      status: "PUBLISHED",
      publishedAt: "2026-12-10T12:00:00.000Z",
      postUrl: "https://instagram.com/reel/1",
      latestMetrics: {
        capturedAt: "2026-12-12T12:00:00.000Z",
        reach: 2000,
        likes: 100,
        comments: 10,
        shares: 5,
        saves: 5,
        engagementRate: 6,
      },
      schemaVersion: 1,
      createdAt: "2026-12-05T00:00:00.000Z",
      updatedAt: "2026-12-12T00:00:00.000Z",
    };

    const delivRows = buildDeliverablesReportRows({
      brands: [BRAND],
      plans: [plan],
      contentItems: [content],
      publications: [pub],
      periodKey: "2026-12",
    });

    expect(delivRows).toHaveLength(1);
    expect(delivRows[0]).toMatchObject({
      brandCode: "BR01",
      contentType: "REEL",
      target: 4,
      delivered: 1,
      remaining: 3,
      completionPercent: 25,
    });

    const perfRows = buildContentPerformanceRows({
      brands: [BRAND],
      publications: [pub],
    });
    expect(perfRows).toHaveLength(1);
    expect(perfRows[0]).toMatchObject({
      reach: 2000,
      engagementRatePercent: 6,
    });
  });

  it("formats UTF-8 CSV with BOM, metadata header, escaping, and formula injection defense", () => {
    const csv = formatCsvReport({
      reportTitle: "Deliverables",
      generatedAtDisplay: "18 Dec 2026, 11:45 am",
      timezone: "Asia/Kolkata",
      headers: ["Brand", "Note"],
      rows: [
        ['Acme, "India"', "=SUM(A1:A2)"],
      ],
    });

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Timezone: Asia/Kolkata");
    expect(csv).toContain('"Acme, ""India"""');
    expect(csv).toContain("'=SUM(A1:A2)");
  });
});
