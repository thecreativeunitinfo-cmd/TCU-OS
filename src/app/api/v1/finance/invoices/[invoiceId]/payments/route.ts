import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { recordPaymentSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { computePaymentAllocation } from "@/features/finance/services/finance";
import type { InvoiceDoc, PaymentDoc, PaymentIdempotencyDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const input = recordPaymentSchema.parse(await req.json());

    const safeIdempotencyDocId = encodeURIComponent(input.idempotencyKey);
    const idempotencyRef = orgSubDoc("paymentIdempotency", safeIdempotencyDocId, ctx.orgId);
    const invoiceRef = orgSubDoc("invoices", invoiceId, ctx.orgId);
    const newPaymentRef = orgCollection("payments", ctx.orgId).doc();

    const { payment, invoice, replayed } = await getAdminDb().runTransaction(async (tx) => {
      const idemSnap = await tx.get(idempotencyRef);
      const invSnap = await tx.get(invoiceRef);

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
          record.type !== "PAYMENT"
        ) {
          throw new AppError(
            409,
            "CONFLICT",
            "Idempotency key already used for a different payment or invoice.",
          );
        }

        const priorPaySnap = await tx.get(orgSubDoc("payments", record.paymentId, ctx.orgId));
        if (!priorPaySnap.exists) {
          throw new AppError(409, "CONFLICT", "Idempotency record references missing payment.");
        }
        return {
          payment: priorPaySnap.data() as PaymentDoc,
          invoice: existingInvoice,
          replayed: true,
        };
      }

      const allocation = computePaymentAllocation({
        invoiceTotalPaise: existingInvoice.totalPaise,
        currentPaidPaise: existingInvoice.paidPaise,
        paymentAmountPaise: input.amountPaise,
        invoiceCurrency: existingInvoice.currency,
        paymentCurrency: input.currency,
        invoiceStatus: existingInvoice.status,
        dueAt: existingInvoice.dueAt,
      });

      const nowIso = new Date().toISOString();
      const paymentDoc: PaymentDoc = {
        id: newPaymentRef.id,
        organizationId: ctx.orgId,
        invoiceId: existingInvoice.id,
        invoiceNumber: existingInvoice.invoiceNumber,
        brandId: existingInvoice.brandId,
        brandName: existingInvoice.brandName,
        amountPaise: input.amountPaise,
        currency: input.currency,
        paidAt: input.paidAt,
        method: input.method,
        transactionReference: input.transactionReference,
        ...(input.proofFileId ? { proofFileId: input.proofFileId } : {}),
        status: "SUCCESS",
        recordedById: ctx.uid,
        ...(input.notes ? { notes: input.notes } : {}),
        idempotencyKey: input.idempotencyKey,
        createdAt: nowIso,
      };

      const idemDoc: PaymentIdempotencyDoc = {
        id: safeIdempotencyDocId,
        organizationId: ctx.orgId,
        paymentId: paymentDoc.id,
        invoiceId: existingInvoice.id,
        amountPaise: input.amountPaise,
        type: "PAYMENT",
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
      tx.set(newPaymentRef, paymentDoc);
      tx.set(invoiceRef, updatedInvoice);

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invoice",
        entityId: invoiceId,
        action: "PAYMENT_RECORDED",
        before: {
          paidPaise: existingInvoice.paidPaise,
          outstandingPaise: existingInvoice.outstandingPaise,
          status: existingInvoice.status,
        },
        after: {
          paymentId: paymentDoc.id,
          amountPaise: paymentDoc.amountPaise,
          paidPaise: updatedInvoice.paidPaise,
          outstandingPaise: updatedInvoice.outstandingPaise,
          status: updatedInvoice.status,
          idempotencyKey: input.idempotencyKey,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return { payment: paymentDoc, invoice: updatedInvoice, replayed: false };
    });

    return ok({ payment, invoice, idempotentReplay: replayed }, replayed ? 200 : 201);
  } catch (err) {
    return handleApiError(err);
  }
}
