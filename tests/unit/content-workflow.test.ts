import { describe, expect, it } from "vitest";
import {
  assertContentStatusTransition,
  getAllowedNextStatuses,
} from "@/features/content/services/content-workflow";

describe("content workflow transitions", () => {
  it("allows standard forward pipeline transitions and revision loop", () => {
    expect(() =>
      assertContentStatusTransition({ from: "BACKLOG", to: "PLANNED" }),
    ).not.toThrow();
    expect(() =>
      assertContentStatusTransition({ from: "IN_REVIEW", to: "IN_PRODUCTION" }),
    ).not.toThrow();
    expect(() =>
      assertContentStatusTransition({ from: "APPROVED", to: "IN_REVIEW" }),
    ).not.toThrow();
  });

  it("rejects skipping straight from BACKLOG to PUBLISHED", () => {
    expect(() =>
      assertContentStatusTransition({ from: "BACKLOG", to: "PUBLISHED" }),
    ).toThrow(/Invalid workflow transition/);
    expect(getAllowedNextStatuses("PUBLISHED")).toEqual([]);
  });

  it("requires a cancellation reason when cancelling content", () => {
    expect(() =>
      assertContentStatusTransition({ from: "PLANNED", to: "CANCELLED" }),
    ).toThrow(/cancellationReason/);

    expect(() =>
      assertContentStatusTransition({
        from: "PLANNED",
        to: "CANCELLED",
        cancellationReason: "Client paused holiday campaign",
      }),
    ).not.toThrow();
  });
});
