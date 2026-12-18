import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { refundPaymentSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { computeRefundAllocation } from "@/features/finance/services/finance";
import type { InvoiceDoc, PaymentDoc, PaymentIdempotencyDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const input = refundPaymentSchema.parse(await req.json());

    const safeIdempotencyDocId = encodeURIComponent(input.idempotencyKey);
    const idempotencyRef = orgSubDoc("paymentIdempotency", safeIdempotencyDocId, ctx.orgId);
    const invoiceRef = orgSubDoc("invoices", invoiceId, ctx.orgId);
    const originalPayRef = orgSubDoc("payments", input.paymentId, ctx.orgId);
    const newRefundRef = orgCollection("payments", ctx.orgId).doc();

    const { refund, invoice, replayed } = await getAdminDb().runTransaction(async (tx) => {
      const idemSnap = await tx.get(idempotencyRef);
      const invSnap = await tx.get(invoiceRef);
      const origSnap = await tx.get(originalPayRef);

      if (!invSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Invoice not found.");
      }
      const existingInvoice = invSnap.data() as InvoiceDoc;
      assertPermission(ctx.member, "invoices", "update", existingInvoice.brandId);

      if (idemSnap.exists) {
        const record = idemSnap.data() as PaymentIdempotencyDoc;
        if (
          record.invoiceId !== invoiceId ||
          record.amountPaise !== input.amountPaise ||
          record.type !== "REFUND"
        ) {
          throw new AppError(409, "CONFLICT", "Idempotency key conflict on refund.");
        }
        const priorRefSnap = await tx.get(orgSubDoc("payments", record.paymentId, ctx.orgId));
        return {
          refund: priorRefSnap.data() as PaymentDoc,
          invoice: existingInvoice,
          replayed: true,
        };
      }

      if (!origSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Original payment record not found.");
      }
      const originalPay = origSnap.data() as PaymentDoc;
      if (originalPay.invoiceId !== invoiceId || originalPay.status !== "SUCCESS") {
        throw new AppError(422, "VALIDATION_ERROR", "Only SUCCESS payments on this invoice can be refunded.");
      }
      if (input.amountPaise > originalPay.amountPaise) {
        throw new AppError(422, "VALIDATION_ERROR", "Refund exceeds original payment amount.");
      }

      const allocation = computeRefundAllocation({
        invoiceTotalPaise: existingInvoice.totalPaise,
        currentPaidPaise: existingInvoice.paidPaise,
        refundAmountPaise: input.amountPaise,
        invoiceCurrency: existingInvoice.currency,
        refundCurrency: originalPay.currency,
        invoiceStatus: existingInvoice.status,
        dueAt: existingInvoice.dueAt,
      });

      const nowIso = new Date().toISOString();
      const refundDoc: PaymentDoc = {
        id: newRefundRef.id,
        organizationId: ctx.orgId,
        invoiceId: existingInvoice.id,
        invoiceNumber: existingInvoice.invoiceNumber,
        brandId: existingInvoice.brandId,
        brandName: existingInvoice.brandName,
        amountPaise: input.amountPaise,
        currency: originalPay.currency,
        paidAt: input.refundedAt,
        method: input.method,
        transactionReference: input.transactionReference,
        status: "REFUNDED",
        recordedById: ctx.uid,
        notes: input.reason,
        idempotencyKey: input.idempotencyKey,
        refundOfPaymentId: originalPay.id,
        createdAt: nowIso,
      };

      const idemDoc: PaymentIdempotencyDoc = {
        id: safeIdempotencyDocId,
        organizationId: ctx.orgId,
        paymentId: refundDoc.id,
        invoiceId: existingInvoice.id,
        amountPaise: input.amountPaise,
        type: "REFUND",
        createdAt: nowIso,
      };

      const updatedInvoice: InvoiceDoc = {
        ...existingInvoice,
        paidPaise: allocation.nextPaidPaise,
        outstandingPaise: allocation.nextOutstandingPaise,
        status: allocation.nextStatus,
        updatedAt: nowIso,
      };

      tx.set(idempotencyRef, idemDoc);
      tx.set(newRefundRef, refundDoc);
      tx.set(invoiceRef, updatedInvoice);

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invoice",
        entityId: invoiceId,
        action: "PAYMENT_REFUNDED",
        before: {
          paidPaise: existingInvoice.paidPaise,
          outstandingPaise: existingInvoice.outstandingPaise,
          status: existingInvoice.status,
        },
        after: {
          refundPaymentId: refundDoc.id,
          refundOfPaymentId: originalPay.id,
          amountPaise: refundDoc.amountPaise,
          paidPaise: updatedInvoice.paidPaise,
          outstandingPaise: updatedInvoice.outstandingPaise,
          status: updatedInvoice.status,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return { refund: refundDoc, invoice: updatedInvoice, replayed: false };
    });

    return ok({ refund, invoice, idempotentReplay: replayed }, replayed ? 200 : 201);
  } catch (err) {
    return handleApiError(err);
  }
}
