import { describe, expect, it } from "vitest";
import { nextVisibleCount, sliceVisibleRows } from "@/lib/utils/pagination";

describe("DataTable progressive pagination helpers", () => {
  it("slices visible rows and clamps to total length", () => {
    const items = Array.from({ length: 60 }, (_, i) => i + 1);

    expect(sliceVisibleRows(items, 25)).toMatchObject({
      effectiveVisibleCount: 25,
      remainingCount: 35,
    });
    expect(sliceVisibleRows(items, 25).visibleRows).toHaveLength(25);

    expect(sliceVisibleRows(items, 100)).toMatchObject({
      effectiveVisibleCount: 60,
      remainingCount: 0,
    });
    expect(sliceVisibleRows(items, -5)).toMatchObject({
      effectiveVisibleCount: 0,
      remainingCount: 60,
    });
  });

  it("advances visible count without exceeding total", () => {
    expect(nextVisibleCount(25, 25, 60)).toBe(50);
    expect(nextVisibleCount(50, 25, 60)).toBe(60);
    expect(nextVisibleCount(60, 25, 60)).toBe(60);
  });
});
