import { describe, expect, it } from "vitest";
import {
  buildLatestMetricsSnapshot,
  calculateEngagementRate,
  validatePublicationState,
} from "@/features/publishing/services/publishing-metrics";

describe("calculateEngagementRate", () => {
  it("computes explicit (likes + comments + shares + saves) / reach * 100 rounded to 2 decimals", () => {
    expect(
      calculateEngagementRate({
        reach: 1000,
        likes: 45,
        comments: 5,
        shares: 3,
        saves: 7,
      }),
    ).toBe(6);

    expect(
      calculateEngagementRate({
        reach: 300,
        likes: 10,
        comments: 2,
      }),
    ).toBe(4);
  });

  it("returns null when reach is missing or <= 0 to avoid division by zero", () => {
    expect(calculateEngagementRate({ likes: 20 })).toBeNull();
    expect(calculateEngagementRate({ reach: 0, likes: 20 })).toBeNull();
    expect(calculateEngagementRate({ reach: -5, likes: 20 })).toBeNull();
  });
});

describe("validatePublicationState", () => {
  it("requires scheduledAt for SCHEDULED publications and publishedAt + postUrl for PUBLISHED", () => {
    expect(() =>
      validatePublicationState({ status: "SCHEDULED" }),
    ).toThrow(/scheduledAt/i);

    expect(() =>
      validatePublicationState({
        status: "SCHEDULED",
        scheduledAt: "2026-12-22T12:30:00.000Z",
      }),
    ).not.toThrow();

    expect(() =>
      validatePublicationState({
        status: "PUBLISHED",
        publishedAt: "2026-12-22T12:30:00.000Z",
      }),
    ).toThrow(/postUrl/i);

    expect(() =>
      validatePublicationState({
        status: "PUBLISHED",
        publishedAt: "2026-12-22T12:30:00.000Z",
        postUrl: "https://instagram.com/reel/abc",
      }),
    ).not.toThrow();
  });

  it("builds Firestore-safe metric snapshots without undefined properties", () => {
    const snap = buildLatestMetricsSnapshot({
      capturedAt: "2026-12-22T14:00:00.000Z",
      reach: 500,
      likes: 25,
    });
    expect(snap).toEqual({
      capturedAt: "2026-12-22T14:00:00.000Z",
      reach: 500,
      likes: 25,
      engagementRate: 5,
    });
    expect("views" in snap).toBe(false);
  });
});
