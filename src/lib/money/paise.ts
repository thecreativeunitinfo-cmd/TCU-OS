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
  details?: string;
  sacCode?: string;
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
    const trimmedDetails = item.details?.trim();
    const trimmedSac = item.sacCode?.trim();
    return {
      description: item.description.trim(),
      ...(trimmedDetails ? { details: trimmedDetails } : {}),
      ...(trimmedSac ? { sacCode: trimmedSac } : {}),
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

/**
 * Parses a decimal major-currency string (e.g. "12500.50") into exact integer minor units (paise)
 * without using IEEE-754 floating-point multiplication.
 */
export function parseMajorToPaise(input: string): number {
  const cleaned = input.trim().replaceAll(",", "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`Invalid monetary amount: "${input}". Expected positive amount with up to 2 decimals.`);
  }
  const [majorStr, minorRaw = ""] = cleaned.split(".");
  const major = Number.parseInt(majorStr ?? "0", 10);
  const minor = Number.parseInt(minorRaw.padEnd(2, "0"), 10);
  return assertIntegerPaise(major * 100 + minor, "parsedPaise");
}
