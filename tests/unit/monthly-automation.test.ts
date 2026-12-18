import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  buildAutoInvoiceNumber,
  getMonthDateBounds,
  isBrandEligibleForRetainerRollover,
  isValidYearMonth,
} from "@/features/finance/services/monthly-automation";
import type { BrandDoc } from "@/types/domain";

function makeBrand(overrides: Partial<BrandDoc> = {}): BrandDoc {
  return {
    id: "brand-1",
    organizationId: "tcu",
    brandCode: "ACME",
    name: "Acme Studio",
    status: "ACTIVE",
    engagementType: "RETAINER",
    monthlyFeePaise: 5000000,
    currency: "INR",
    schemaVersion: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("monthly automation helpers", () => {
  it("validates YYYY-MM format strictly", () => {
    expect(isValidYearMonth("2026-12")).toBe(true);
    expect(isValidYearMonth("2027-01")).toBe(true);
    expect(isValidYearMonth("2026-13")).toBe(false);
    expect(isValidYearMonth("2026-00")).toBe(false);
    expect(isValidYearMonth("26-12")).toBe(false);
  });

  it("computes accurate month bounds including leap years", () => {
    expect(getMonthDateBounds("2026-02")).toEqual({
      periodStart: "2026-02-01",
      periodEnd: "2026-02-28",
      dueAt: "2026-02-07T23:59:59+05:30",
    });
    expect(getMonthDateBounds("2028-02").periodEnd).toBe("2028-02-29");
    expect(getMonthDateBounds("2026-12").periodEnd).toBe("2026-12-31");
  });

  it("builds deterministic sequential invoice numbers", () => {
    expect(buildAutoInvoiceNumber("2026-12", 1)).toBe("TCU-202612-001");
    expect(buildAutoInvoiceNumber("2027-01", 42)).toBe("TCU-202701-042");
  });

  it("includes only active non-archived retainer brands", () => {
    expect(isBrandEligibleForRetainerRollover(makeBrand())).toBe(true);
    expect(isBrandEligibleForRetainerRollover(makeBrand({ status: "PAUSED" }))).toBe(false);
    expect(isBrandEligibleForRetainerRollover(makeBrand({ status: "ARCHIVED" }))).toBe(false);
    expect(
      isBrandEligibleForRetainerRollover(makeBrand({ archivedAt: "2026-12-10T00:00:00.000Z" })),
    ).toBe(false);
    expect(isBrandEligibleForRetainerRollover(makeBrand({ engagementType: "FREELANCE" }))).toBe(
      false,
    );
    expect(isBrandEligibleForRetainerRollover(makeBrand({ engagementType: "PROJECT" }))).toBe(
      false,
    );
  });
});
