import { describe, expect, it } from "vitest";
import {
  addPaise,
  assertIntegerPaise,
  assertPositivePaise,
  assertSameCurrency,
  calculateInvoiceTotals,
  formatMoneyFromPaise,
  parseMajorToPaise,
  subtractPaise,
} from "@/lib/money/paise";

describe("integer paise money helpers", () => {
  it("adds and subtracts integer paise without floating-point drift", () => {
    expect(addPaise(2500000, 1000000)).toBe(3500000);
    expect(subtractPaise(2500000, 1000000)).toBe(1500000);
    expect(subtractPaise(2500000, 2500000)).toBe(0);
  });

  it("rejects non-integer floating-point amounts", () => {
    expect(() => assertIntegerPaise(100.5)).toThrow();
    expect(() => assertPositivePaise(0)).toThrow();
  });

  it("validates matching currencies", () => {
    expect(() => assertSameCurrency("INR", "inr")).not.toThrow();
    expect(() => assertSameCurrency("INR", "USD")).toThrow(/Currency mismatch/);
  });

  it("calculates invoice totals accurately from line items and tax", () => {
    const result = calculateInvoiceTotals(
      [
        { description: "Monthly Retainer", quantity: 1, unitAmountPaise: 2000000 },
        { description: "Extra Reel Shoot", quantity: 2, unitAmountPaise: 250000 },
      ],
      450000,
    );

    expect(result.subtotalPaise).toBe(2500000);
    expect(result.taxPaise).toBe(450000);
    expect(result.totalPaise).toBe(2950000);
    expect(result.lineItems[1]?.lineTotalPaise).toBe(500000);
  });

  it("formats INR values cleanly", () => {
    expect(formatMoneyFromPaise(2500000, "INR")).toBe("₹25,000");
    expect(formatMoneyFromPaise(2500050, "INR")).toBe("₹25,000.50");
    expect(formatMoneyFromPaise(-100000, "INR")).toBe("-₹1,000");
  });

  it("parses major decimal strings to exact integer paise without float drift", () => {
    expect(parseMajorToPaise("19.99")).toBe(1999);
    expect(parseMajorToPaise("25,000.5")).toBe(2500050);
    expect(parseMajorToPaise("0")).toBe(0);
    expect(() => parseMajorToPaise("12.345")).toThrow();
    expect(() => parseMajorToPaise("-10")).toThrow();
  });
});
