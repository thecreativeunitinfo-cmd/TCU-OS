import { NextRequest, NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { generateInvoicePdfBytes } from "@/features/finance/services/invoice-pdf";
import type { BrandDoc, InvoiceDoc, OrganizationDoc, PaymentDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const invSnap = await orgSubDoc("invoices", invoiceId, ctx.orgId).get();

    if (!invSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Invoice not found.");
    }

    const invoice = invSnap.data() as InvoiceDoc;
    assertPermission(ctx.member, "invoices", "read", invoice.brandId);

    const [brandSnap, settingsSnap, paySnap] = await Promise.all([
      orgSubDoc("brands", invoice.brandId, ctx.orgId).get(),
      orgSubDoc("settings", "general", ctx.orgId).get(),
      orgCollection("payments", ctx.orgId).where("invoiceId", "==", invoiceId).get(),
    ]);

    const brand = brandSnap.exists ? (brandSnap.data() as BrandDoc) : null;
    const organization = settingsSnap.exists ? (settingsSnap.data() as OrganizationDoc) : null;
    const payments = paySnap.docs
      .map((d) => d.data() as PaymentDoc)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));

    const bytes = await generateInvoicePdfBytes({
      invoice,
      brand,
      organization,
      payments,
    });

    await recordAuditEvent({
      actorUserId: ctx.uid,
      entityType: "invoice",
      entityId: invoiceId,
      action: "INVOICE_PDF_EXPORTED",
      after: { invoiceNumber: invoice.invoiceNumber },
      orgId: ctx.orgId,
    });

    const safeFilename = invoice.invoiceNumber.replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
