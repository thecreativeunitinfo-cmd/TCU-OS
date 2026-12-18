import { describe, expect, it } from "vitest";
import {
  computeFinanceSummary,
  computePaymentAllocation,
  computeRefundAllocation,
  isInvoicePastDue,
  reconcileInvoiceBalances,
} from "@/features/finance/services/finance";
import type { ExpenseDoc, InvoiceDoc, PaymentDoc } from "@/types/domain";

function makeInvoice(overrides: Partial<InvoiceDoc> = {}): InvoiceDoc {
  return {
    id: "inv-1",
    organizationId: "tcu",
    brandId: "BR01",
    brandName: "Acme Foods",
    invoiceNumber: "TCU-2026-001",
    billingPeriodStart: "2026-12-01",
    billingPeriodEnd: "2026-12-31",
    issuedAt: "2026-12-01T10:00:00.000Z",
    dueAt: "2026-12-15T18:29:59.000Z",
    currency: "INR",
    lineItems: [
      {
        description: "Monthly Retainer",
        quantity: 1,
        unitAmountPaise: 5000000,
        lineTotalPaise: 5000000,
      },
    ],
    subtotalPaise: 5000000,
    taxPaise: 900000,
    totalPaise: 5900000,
    paidPaise: 0,
    outstandingPaise: 5900000,
    status: "ISSUED",
    createdById: "owner",
    schemaVersion: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("finance domain rules", () => {
  it("handles partial and full payments accurately in integer paise", () => {
    const partial = computePaymentAllocation({
      invoiceTotalPaise: 5900000,
      currentPaidPaise: 0,
      paymentAmountPaise: 2000000,
      invoiceCurrency: "INR",
      paymentCurrency: "INR",
      invoiceStatus: "ISSUED",
      dueAt: "2026-12-30T00:00:00.000Z",
      now: new Date("2026-12-18T10:00:00.000Z"),
    });
    expect(partial).toEqual({
      nextPaidPaise: 2000000,
      nextOutstandingPaise: 3900000,
      nextStatus: "PARTIALLY_PAID",
    });

    const settled = computePaymentAllocation({
      invoiceTotalPaise: 5900000,
      currentPaidPaise: 2000000,
      paymentAmountPaise: 3900000,
      invoiceCurrency: "INR",
      paymentCurrency: "INR",
      invoiceStatus: "PARTIALLY_PAID",
      dueAt: "2026-12-30T00:00:00.000Z",
      now: new Date("2026-12-18T10:00:00.000Z"),
    });
    expect(settled).toEqual({
      nextPaidPaise: 5900000,
      nextOutstandingPaise: 0,
      nextStatus: "PAID",
    });
  });

  it("rejects overpayment, currency mismatch, and payments against DRAFT invoices", () => {
    expect(() =>
      computePaymentAllocation({
        invoiceTotalPaise: 100000,
        currentPaidPaise: 0,
        paymentAmountPaise: 100001,
        invoiceCurrency: "INR",
        paymentCurrency: "INR",
        invoiceStatus: "ISSUED",
      }),
    ).toThrow(/exceeds outstanding/);

    expect(() =>
      computePaymentAllocation({
        invoiceTotalPaise: 100000,
        currentPaidPaise: 0,
        paymentAmountPaise: 50000,
        invoiceCurrency: "INR",
        paymentCurrency: "USD",
        invoiceStatus: "ISSUED",
      }),
    ).toThrow(/Currency mismatch/);

    expect(() =>
      computePaymentAllocation({
        invoiceTotalPaise: 100000,
        currentPaidPaise: 0,
        paymentAmountPaise: 50000,
        invoiceCurrency: "INR",
        paymentCurrency: "INR",
        invoiceStatus: "DRAFT",
      }),
    ).toThrow(/DRAFT/);
  });

  it("handles refunds, overdue checks, summary totals, and reconciliation", () => {
    const inv = makeInvoice({ paidPaise: 2000000, outstandingPaise: 3900000, status: "PARTIALLY_PAID" });
    expect(isInvoicePastDue(inv, new Date("2026-12-18T10:00:00.000Z"))).toBe(true);

    const afterRefund = computeRefundAllocation({
      invoiceTotalPaise: inv.totalPaise,
      currentPaidPaise: 2000000,
      refundAmountPaise: 500000,
      invoiceCurrency: "INR",
      refundCurrency: "INR",
      invoiceStatus: "PARTIALLY_PAID",
      dueAt: "2026-12-30T00:00:00.000Z",
      now: new Date("2026-12-18T10:00:00.000Z"),
    });
    expect(afterRefund).toEqual({
      nextPaidPaise: 1500000,
      nextOutstandingPaise: 4400000,
      nextStatus: "PARTIALLY_PAID",
    });

    const payments: PaymentDoc[] = [
      {
        id: "pay-1",
        organizationId: "tcu",
        invoiceId: "inv-1",
        invoiceNumber: "TCU-2026-001",
        brandId: "BR01",
        brandName: "Acme Foods",
        amountPaise: 2000000,
        currency: "INR",
        paidAt: "2026-12-05T10:00:00.000Z",
        method: "UPI",
        transactionReference: "UTR-1",
        status: "SUCCESS",
        recordedById: "owner",
        idempotencyKey: "k-1",
        createdAt: "2026-12-05T10:00:00.000Z",
      },
    ];

    const expenses: ExpenseDoc[] = [
      {
        id: "exp-1",
        organizationId: "tcu",
        expenseCode: "EXP-1",
        category: "FREELANCE",
        vendorOrPayee: "Editor",
        description: "Cut 2 reels",
        incurredAt: "2026-12-06T10:00:00.000Z",
        amountPaise: 400000,
        currency: "INR",
        paymentMethod: "UPI",
        status: "PAID",
        createdById: "owner",
        schemaVersion: 1,
        createdAt: "2026-12-06T10:00:00.000Z",
        updatedAt: "2026-12-06T10:00:00.000Z",
      },
    ];

    const summary = computeFinanceSummary({
      invoices: [inv],
      payments,
      expenses,
      now: new Date("2026-12-18T10:00:00.000Z"),
    });
    expect(summary).toMatchObject({
      invoicedValuePaise: 5900000,
      collectedCashPaise: 2000000,
      outstandingReceivablesPaise: 3900000,
      overdueReceivablesPaise: 3900000,
      paidExpensesPaise: 400000,
      netRecordedCashMovementPaise: 1600000,
      overdueInvoiceCount: 1,
    });

    expect(reconcileInvoiceBalances({ invoice: inv, payments }).isBalanced).toBe(true);
  });
});
