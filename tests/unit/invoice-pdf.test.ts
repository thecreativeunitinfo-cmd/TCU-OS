import { describe, expect, it } from "vitest";
import { generateInvoicePdfBytes, toWinAnsiSafeText } from "@/features/finance/services/invoice-pdf";
import type { BrandDoc, InvoiceDoc, OrganizationDoc, PaymentDoc } from "@/types/domain";

describe("invoice PDF generator", () => {
  it("normalizes Unicode symbols such as Rupee and dashes for WinAnsi safety", () => {
    expect(toWinAnsiSafeText("₹25,000 — Retainer ‘Dec’ → Jan")).toBe(
      "INR 25,000 - Retainer 'Dec' -> Jan",
    );
  });

  it("generates a valid PDF binary with line items, GST, and partial payment ledger", async () => {
    const invoice: InvoiceDoc = {
      id: "inv-pdf-1",
      organizationId: "tcu",
      brandId: "BR01",
      brandName: "Sample Brand ₹",
      clientContactName: "Primary Contact",
      invoiceNumber: "TCU-2026-014",
      billingPeriodStart: "2026-12-01",
      billingPeriodEnd: "2026-12-31",
      issuedAt: "2026-12-01T10:00:00.000Z",
      dueAt: "2026-12-15T18:29:59.000Z",
      paymentTerms: "Net 15 Days",
      taxLabel: "GST (18%)",
      currency: "INR",
      lineItems: [
        {
          description: "Monthly Social Media Retainer — Reels & Carousels",
          details: "Includes 8 Reels, 4 Carousels & 12 Stories",
          sacCode: "998361",
          quantity: 1,
          unitAmountPaise: 4500000,
          lineTotalPaise: 4500000,
        },
        {
          description: "Full-Day Product Shoot",
          sacCode: "999613",
          quantity: 1,
          unitAmountPaise: 1200000,
          lineTotalPaise: 1200000,
        },
      ],
      subtotalPaise: 5700000,
      taxPaise: 1026000,
      totalPaise: 6726000,
      paidPaise: 3500000,
      outstandingPaise: 3226000,
      status: "PARTIALLY_PAID",
      notes: "Payable via NEFT — quote TCU-2026-014",
      createdById: "owner",
      schemaVersion: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-04T00:00:00.000Z",
    };

    const brand: BrandDoc = {
      id: "BR01",
      organizationId: "tcu",
      brandCode: "BR01",
      name: "Sample Brand",
      legalName: "Sample Brand Pvt. Ltd.",
      billingAddress: "Chhatrapati Sambhajinagar, Maharashtra",
      gstin: "27AAAAA0000A1Z5",
      placeOfSupply: "Maharashtra (27)",
      sector: "FMCG",
      packageName: "Growth Retainer",
      status: "ACTIVE",
      monthlyFeePaise: 4500000,
      currency: "INR",
      schemaVersion: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const organization: OrganizationDoc = {
      id: "tcu",
      name: "The Creative Unit",
      timezone: "Asia/Kolkata",
      defaultCurrency: "INR",
      deliverableCountingRule: "CREATIVE",
      schemaVersion: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const payments: PaymentDoc[] = [
      {
        id: "pay-1",
        organizationId: "tcu",
        invoiceId: "inv-pdf-1",
        invoiceNumber: "TCU-2026-014",
        brandId: "BR01",
        brandName: "Sample Brand",
        amountPaise: 3500000,
        currency: "INR",
        paidAt: "2026-12-04T10:00:00.000Z",
        method: "NEFT",
        transactionReference: "UTR-123456",
        status: "SUCCESS",
        recordedById: "owner",
        idempotencyKey: "idem-1",
        createdAt: "2026-12-04T10:00:00.000Z",
      },
    ];

    const bytes = await generateInvoicePdfBytes({ invoice, brand, organization, payments });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);
    const header = new TextDecoder().decode(bytes.slice(0, 7));
    expect(header).toBe("%PDF-1.");
  });
});
