import { AppError } from "@/lib/api/response";
import {
  addPaise,
  assertPositivePaise,
  assertSameCurrency,
  subtractPaise,
} from "@/lib/money/paise";
import type { ExpenseDoc, InvoiceDoc, InvoiceStatus, PaymentDoc } from "@/types/domain";

export function isInvoicePastDue(invoice: Pick<InvoiceDoc, "status" | "dueAt" | "outstandingPaise">, now = new Date()): boolean {
  if (
    invoice.status !== "ISSUED" &&
    invoice.status !== "PARTIALLY_PAID" &&
    invoice.status !== "OVERDUE"
  ) {
    return false;
  }
  if (invoice.outstandingPaise <= 0 || !invoice.dueAt) {
    return false;
  }
  const dueMs = Date.parse(invoice.dueAt);
  return !Number.isNaN(dueMs) && dueMs < now.getTime();
}

export function computePaymentAllocation(params: {
  invoiceTotalPaise: number;
  currentPaidPaise: number;
  paymentAmountPaise: number;
  invoiceCurrency: string;
  paymentCurrency: string;
  invoiceStatus: InvoiceStatus;
  dueAt?: string;
  now?: Date;
}): {
  nextPaidPaise: number;
  nextOutstandingPaise: number;
  nextStatus: InvoiceStatus;
} {
  if (
    params.invoiceStatus === "DRAFT" ||
    params.invoiceStatus === "PAID" ||
    params.invoiceStatus === "CANCELLED"
  ) {
    throw new AppError(
      409,
      "CONFLICT",
      `Cannot record a payment against a ${params.invoiceStatus} invoice.`,
    );
  }

  try {
    assertSameCurrency(params.invoiceCurrency, params.paymentCurrency);
    assertPositivePaise(params.paymentAmountPaise, "amountPaise");
  } catch (err) {
    throw new AppError(422, "VALIDATION_ERROR", err instanceof Error ? err.message : "Invalid payment.");
  }

  const currentOutstanding = subtractPaise(params.invoiceTotalPaise, params.currentPaidPaise);
  if (params.paymentAmountPaise > currentOutstanding) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `Payment (${params.paymentAmountPaise} paise) exceeds outstanding balance (${currentOutstanding} paise).`,
    );
  }

  const nextPaidPaise = addPaise(params.currentPaidPaise, params.paymentAmountPaise);
  const nextOutstandingPaise = subtractPaise(params.invoiceTotalPaise, nextPaidPaise);

  let nextStatus: InvoiceStatus = "PARTIALLY_PAID";
  if (nextOutstandingPaise === 0) {
    nextStatus = "PAID";
  } else if (
    params.dueAt &&
    !Number.isNaN(Date.parse(params.dueAt)) &&
    Date.parse(params.dueAt) < (params.now ?? new Date()).getTime()
  ) {
    nextStatus = "OVERDUE";
  }

  return { nextPaidPaise, nextOutstandingPaise, nextStatus };
}

export function computeRefundAllocation(params: {
  invoiceTotalPaise: number;
  currentPaidPaise: number;
  refundAmountPaise: number;
  invoiceCurrency: string;
  refundCurrency: string;
  invoiceStatus: InvoiceStatus;
  dueAt?: string;
  now?: Date;
}): {
  nextPaidPaise: number;
  nextOutstandingPaise: number;
  nextStatus: InvoiceStatus;
} {
  if (params.invoiceStatus === "DRAFT" || params.invoiceStatus === "CANCELLED") {
    throw new AppError(
      409,
      "CONFLICT",
      `Cannot record a refund against a ${params.invoiceStatus} invoice.`,
    );
  }

  try {
    assertSameCurrency(params.invoiceCurrency, params.refundCurrency);
    assertPositivePaise(params.refundAmountPaise, "amountPaise");
  } catch (err) {
    throw new AppError(422, "VALIDATION_ERROR", err instanceof Error ? err.message : "Invalid refund.");
  }

  if (params.refundAmountPaise > params.currentPaidPaise) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `Refund (${params.refundAmountPaise} paise) exceeds collected total (${params.currentPaidPaise} paise).`,
    );
  }

  const nextPaidPaise = subtractPaise(params.currentPaidPaise, params.refundAmountPaise);
  const nextOutstandingPaise = subtractPaise(params.invoiceTotalPaise, nextPaidPaise);

  const pastDue =
    Boolean(params.dueAt) &&
    !Number.isNaN(Date.parse(params.dueAt as string)) &&
    Date.parse(params.dueAt as string) < (params.now ?? new Date()).getTime();

  let nextStatus: InvoiceStatus;
  if (nextOutstandingPaise === 0) {
    nextStatus = "PAID";
  } else if (pastDue) {
    nextStatus = "OVERDUE";
  } else if (nextPaidPaise > 0) {
    nextStatus = "PARTIALLY_PAID";
  } else {
    nextStatus = "ISSUED";
  }

  return { nextPaidPaise, nextOutstandingPaise, nextStatus };
}

export interface FinanceSummaryMetrics {
  currency: string;
  invoicedValuePaise: number;
  collectedCashPaise: number;
  outstandingReceivablesPaise: number;
  overdueReceivablesPaise: number;
  paidExpensesPaise: number;
  pendingExpensesPaise: number;
  netRecordedCashMovementPaise: number;
  overdueInvoiceCount: number;
}

/**
 * Computes separate operational finance totals in integer paise per ANALYTICS_REPORTING.md §6.
 * Net recorded cash movement = collected payments minus paid expenses (not statutory accounting profit).
 */
export function computeFinanceSummary(params: {
  invoices: InvoiceDoc[];
  payments: PaymentDoc[];
  expenses: ExpenseDoc[];
  fromIso?: string;
  toIso?: string;
  now?: Date;
}): FinanceSummaryMetrics {
  const now = params.now ?? new Date();
  let invoicedValuePaise = 0;
  let outstandingReceivablesPaise = 0;
  let overdueReceivablesPaise = 0;
  let overdueInvoiceCount = 0;

  for (const inv of params.invoices) {
    if (inv.status === "DRAFT" || inv.status === "CANCELLED") continue;

    const issueRef = inv.issuedAt ?? inv.createdAt;
    const inPeriod =
      (!params.fromIso || issueRef >= params.fromIso) &&
      (!params.toIso || issueRef <= params.toIso);
    if (inPeriod) {
      invoicedValuePaise = addPaise(invoicedValuePaise, inv.totalPaise);
    }

    if (inv.outstandingPaise > 0) {
      outstandingReceivablesPaise = addPaise(outstandingReceivablesPaise, inv.outstandingPaise);
      if (inv.status === "OVERDUE" || isInvoicePastDue(inv, now)) {
        overdueReceivablesPaise = addPaise(overdueReceivablesPaise, inv.outstandingPaise);
        overdueInvoiceCount += 1;
      }
    }
  }

  let collectedCashPaise = 0;
  for (const pay of params.payments) {
    const inPeriod =
      (!params.fromIso || pay.paidAt >= params.fromIso) &&
      (!params.toIso || pay.paidAt <= params.toIso);
    if (!inPeriod) continue;

    if (pay.status === "SUCCESS") {
      collectedCashPaise = addPaise(collectedCashPaise, pay.amountPaise);
    } else if (pay.status === "REFUNDED") {
      collectedCashPaise = subtractPaise(collectedCashPaise, pay.amountPaise);
    }
  }

  let paidExpensesPaise = 0;
  let pendingExpensesPaise = 0;
  for (const exp of params.expenses) {
    if (exp.status === "CANCELLED") continue;
    const inPeriod =
      (!params.fromIso || exp.incurredAt >= params.fromIso) &&
      (!params.toIso || exp.incurredAt <= params.toIso);
    if (!inPeriod) continue;

    if (exp.status === "PAID") {
      paidExpensesPaise = addPaise(paidExpensesPaise, exp.amountPaise);
    } else if (exp.status === "PENDING" || exp.status === "PLANNED") {
      pendingExpensesPaise = addPaise(pendingExpensesPaise, exp.amountPaise);
    }
  }

  return {
    currency: "INR",
    invoicedValuePaise,
    collectedCashPaise,
    outstandingReceivablesPaise,
    overdueReceivablesPaise,
    paidExpensesPaise,
    pendingExpensesPaise,
    netRecordedCashMovementPaise: subtractPaise(collectedCashPaise, paidExpensesPaise),
    overdueInvoiceCount,
  };
}

export interface InvoiceReconciliationResult {
  invoiceId: string;
  invoiceNumber: string;
  storedPaidPaise: number;
  computedPaidPaise: number;
  storedOutstandingPaise: number;
  computedOutstandingPaise: number;
  isBalanced: boolean;
}

export function reconcileInvoiceBalances(params: {
  invoice: InvoiceDoc;
  payments: PaymentDoc[];
}): InvoiceReconciliationResult {
  let computedPaidPaise = 0;
  for (const p of params.payments) {
    if (p.invoiceId !== params.invoice.id) continue;
    if (p.status === "SUCCESS") {
      computedPaidPaise = addPaise(computedPaidPaise, p.amountPaise);
    } else if (p.status === "REFUNDED") {
      computedPaidPaise = subtractPaise(computedPaidPaise, p.amountPaise);
    }
  }

  const computedOutstandingPaise = subtractPaise(params.invoice.totalPaise, computedPaidPaise);
  const isBalanced =
    computedPaidPaise === params.invoice.paidPaise &&
    computedOutstandingPaise === params.invoice.outstandingPaise;

  return {
    invoiceId: params.invoice.id,
    invoiceNumber: params.invoice.invoiceNumber,
    storedPaidPaise: params.invoice.paidPaise,
    computedPaidPaise,
    storedOutstandingPaise: params.invoice.outstandingPaise,
    computedOutstandingPaise,
    isBalanced,
  };
}
