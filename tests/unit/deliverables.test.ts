import { describe, expect, it } from "vitest";
import { calculateDeliverableProgress } from "@/features/brands/services/deliverables";
import type { ContentItemDoc, DeliverablePlanDoc, PublicationDoc } from "@/types/domain";

const basePlan: DeliverablePlanDoc = {
  id: "plan-dec",
  organizationId: "tcu",
  brandId: "BR01",
  brandName: "Brand 01",
  periodStart: "2026-12-01",
  periodEnd: "2026-12-31",
  status: "ACTIVE",
  targets: {
    REEL: { targetCount: 4, countingRule: "CREATIVE" },
    STORY: { targetCount: 0, countingRule: "CREATIVE" },
  },
  schemaVersion: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

function makeContent(overrides: Partial<ContentItemDoc>): ContentItemDoc {
  return {
    id: "c-1",
    organizationId: "tcu",
    brandId: "BR01",
    brandName: "Brand 01",
    contentCode: "BR01-001",
    title: "Reel 1",
    contentType: "REEL",
    platforms: ["INSTAGRAM", "FACEBOOK"],
    brief: "",
    referenceUrls: [],
    priority: "MEDIUM",
    workflowStatus: "PLANNED",
    targetPublishDate: "2026-12-15",
    schemaVersion: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

function makePublication(overrides: Partial<PublicationDoc>): PublicationDoc {
  return {
    id: "pub-1",
    organizationId: "tcu",
    brandId: "BR01",
    brandName: "Brand 01",
    contentId: "c-1",
    contentTitle: "Reel 1",
    platform: "INSTAGRAM",
    status: "PUBLISHED",
    publishedAt: "2026-12-15T10:00:00.000Z",
    schemaVersion: 1,
    createdAt: "2026-12-15T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
    ...overrides,
  };
}

describe("deliverable counting engine", () => {
  it("counts cross-posted creative once under CREATIVE rule and ignores SCHEDULED/CANCELLED", () => {
    const contentItems: ContentItemDoc[] = [
      makeContent({ id: "c-1", workflowStatus: "READY_TO_PUBLISH" }),
      makeContent({ id: "c-2", contentCode: "BR01-002", workflowStatus: "PLANNED" }),
      makeContent({ id: "c-3", contentCode: "BR01-003", workflowStatus: "CANCELLED" }),
      makeContent({
        id: "c-4",
        contentCode: "BR01-004",
        workflowStatus: "APPROVED",
        manualDeliveryException: {
          delivered: true,
          reason: "Delivered directly for WhatsApp broadcast",
          markedById: "user-1",
          markedAt: "2026-12-16T00:00:00.000Z",
        },
      }),
    ];

    const publications: PublicationDoc[] = [
      // Cross-posted c-1 to Instagram and Facebook: must count once under CREATIVE
      makePublication({ id: "p-1", contentId: "c-1", platform: "INSTAGRAM", status: "PUBLISHED" }),
      makePublication({ id: "p-2", contentId: "c-1", platform: "FACEBOOK", status: "PUBLISHED" }),
      // Scheduled publication for c-2 must NOT count as delivered
      makePublication({ id: "p-3", contentId: "c-2", platform: "INSTAGRAM", status: "SCHEDULED" }),
    ];

    const result = calculateDeliverableProgress({
      plan: basePlan,
      contentItems,
      publications,
      referenceDateIso: "2026-12-26",
    });

    const reel = result.items.find((i) => i.contentType === "REEL")!;
    expect(reel.target).toBe(4);
    expect(reel.delivered).toBe(2); // c-1 (published) + c-4 (manual exception)
    expect(reel.remaining).toBe(2);
    expect(reel.completionPercent).toBe(50);

    const story = result.items.find((i) => i.contentType === "STORY")!;
    expect(story.target).toBe(0);
    expect(story.completionPercent).toBe(0); // no NaN / division-by-zero
  });

  it("counts each published placement under PER_PLATFORM rule and flags pacing risk", () => {
    const perPlatformPlan: DeliverablePlanDoc = {
      ...basePlan,
      targets: {
        REEL: { targetCount: 5, countingRule: "PER_PLATFORM" },
      },
    };

    const contentItems = [makeContent({ id: "c-1", workflowStatus: "PUBLISHED" })];
    const publications = [
      makePublication({ id: "p-1", contentId: "c-1", platform: "INSTAGRAM", status: "PUBLISHED" }),
      makePublication({ id: "p-2", contentId: "c-1", platform: "FACEBOOK", status: "PUBLISHED" }),
    ];

    const result = calculateDeliverableProgress({
      plan: perPlatformPlan,
      contentItems,
      publications,
      referenceDateIso: "2026-12-28", // >=75% elapsed, 2/5 (40% < 50%) -> atRisk
    });

    expect(result.totalDelivered).toBe(2);
    expect(result.totalRemaining).toBe(3);
    expect(result.atRisk).toBe(true);
  });
});
