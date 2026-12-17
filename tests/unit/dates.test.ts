import { describe, expect, it } from "vitest";
import { getTodayIsoDate, isPastDue, isValidIsoDate } from "@/lib/dates/ist";

describe("date and IST helpers", () => {
  it("validates real YYYY-MM-DD calendar dates and rejects impossible ones", () => {
    expect(isValidIsoDate("2026-12-17")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("17-12-2026")).toBe(false);
  });

  it("computes IST YYYY-MM-DD consistently across UTC midnight boundaries", () => {
    // 2026-12-17T20:00:00.000Z is 2026-12-18 01:30 IST
    const utcEvening = new Date("2026-12-17T20:00:00.000Z");
    expect(getTodayIsoDate("Asia/Kolkata", utcEvening)).toBe("2026-12-18");
  });

  it("identifies past-due timestamps accurately", () => {
    const now = new Date("2026-12-17T10:00:00.000Z");
    expect(isPastDue("2026-12-16T10:00:00.000Z", now)).toBe(true);
    expect(isPastDue("2026-12-18T10:00:00.000Z", now)).toBe(false);
    expect(isPastDue(undefined, now)).toBe(false);
  });
});
