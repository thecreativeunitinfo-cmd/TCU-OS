import { DEFAULT_CURRENCY } from "@/types/domain";

/**
 * Ensures a monetary value is a safe integer representing minor units (paise).
 * Floating-point arithmetic is explicitly prohibited for money.
 */
export function assertIntegerPaise(value: number, label = "amountPaise"): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer in minor units (paise). Received: ${value}`);
  }
  return value;
}

export function assertNonNegativePaise(value: number, label = "amountPaise"): number {
  assertIntegerPaise(value, label);
  if (value < 0) {
    throw new Error(`${label} cannot be negative. Received: ${value}`);
  }
  return value;
}

export function assertPositivePaise(value: number, label = "amountPaise"): number {
  assertIntegerPaise(value, label);
  if (value <= 0) {
    throw new Error(`${label} must be greater than zero. Received: ${value}`);
  }
  return value;
}

export function addPaise(a: number, b: number): number {
  return assertIntegerPaise(assertIntegerPaise(a, "a") + assertIntegerPaise(b, "b"), "sum");
}

export function subtractPaise(a: number, b: number): number {
  return assertIntegerPaise(assertIntegerPaise(a, "a") - assertIntegerPaise(b, "b"), "difference");
}

export function assertSameCurrency(expected: string, actual: string): void {
  if (expected.toUpperCase() !== actual.toUpperCase()) {
    throw new Error(`Currency mismatch: expected ${expected}, got ${actual}.`);
  }
}

export interface RawLineItemInput {
  description: string;
  quantity: number;
  unitAmountPaise: number;
}

export interface ComputedInvoiceTotals {
  lineItems: Array<RawLineItemInput & { lineTotalPaise: number }>;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
}

/**
 * Computes invoice line totals, subtotal, tax, and grand total using integer math only.
 */
export function calculateInvoiceTotals(
  rawItems: RawLineItemInput[],
  taxPaise = 0,
): ComputedInvoiceTotals {
  assertNonNegativePaise(taxPaise, "taxPaise");

  let subtotalPaise = 0;
  const lineItems = rawItems.map((item, idx) => {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new Error(`Line item ${idx + 1} quantity must be a positive integer.`);
    }
    const unit = assertNonNegativePaise(item.unitAmountPaise, `lineItems[${idx}].unitAmountPaise`);
    const lineTotalPaise = assertIntegerPaise(item.quantity * unit, "lineTotalPaise");
    subtotalPaise = addPaise(subtotalPaise, lineTotalPaise);
    return {
      description: item.description.trim(),
      quantity: item.quantity,
      unitAmountPaise: unit,
      lineTotalPaise,
    };
  });

  const totalPaise = addPaise(subtotalPaise, taxPaise);
  return { lineItems, subtotalPaise, taxPaise, totalPaise };
}

/**
 * Formats integer paise into a localized currency display string (defaults to INR ₹).
 * Uses integer division & remainder to avoid IEEE-754 rounding drift.
 */
export function formatMoneyFromPaise(
  amountPaise: number,
  currency = DEFAULT_CURRENCY,
  locale = "en-IN",
): string {
  assertIntegerPaise(amountPaise, "amountPaise");
  const isNegative = amountPaise < 0;
  const absPaise = Math.abs(amountPaise);
  const major = Math.floor(absPaise / 100);
  const minor = absPaise % 100;

  const formattedMajor = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(major);

  const prefix = isNegative ? "-" : "";
  if (minor === 0) {
    return `${prefix}${formattedMajor}`;
  }
  return `${prefix}${formattedMajor}.${String(minor).padStart(2, "0")}`;
}
