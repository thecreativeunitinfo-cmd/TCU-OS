import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { calculateInvoiceTotals } from "@/lib/money/paise";
import { updateInvoiceSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { InvoiceDoc, PaymentDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const snap = await orgSubDoc("invoices", invoiceId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Invoice not found.");
    }

    const invoice = snap.data() as InvoiceDoc;
    assertPermission(ctx.member, "invoices", "read", invoice.brandId);

    const paySnap = await orgCollection("payments", ctx.orgId)
      .where("invoiceId", "==", invoiceId)
      .get();

    const payments = paySnap.docs
      .map((d) => d.data() as PaymentDoc)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.createdAt.localeCompare(a.createdAt));

    return ok({ invoice, payments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const input = updateInvoiceSchema.parse(await req.json());
    const ref = orgSubDoc("invoices", invoiceId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Invoice not found.");
      }

      const existing = snap.data() as InvoiceDoc;
      assertPermission(ctx.member, "invoices", "update", existing.brandId);

      if (existing.status !== "DRAFT" && input.status !== "CANCELLED") {
        throw new AppError(
          409,
          "CONFLICT",
          "Only DRAFT invoices can have line items, period, or totals edited. Issued invoices use explicit payment/refund actions.",
        );
      }

      if (input.status === "CANCELLED" && existing.paidPaise > 0) {
        throw new AppError(
          409,
          "CONFLICT",
          "Invoices with recorded payments cannot be cancelled without refunding first.",
        );
      }

      const nextPeriodStart = input.billingPeriodStart ?? existing.billingPeriodStart;
      const nextPeriodEnd = input.billingPeriodEnd ?? existing.billingPeriodEnd;
      if (nextPeriodEnd < nextPeriodStart) {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          "billingPeriodEnd must be on or after billingPeriodStart.",
        );
      }

      const nextTotals =
        input.lineItems || input.taxPaise !== undefined
          ? calculateInvoiceTotals(
              input.lineItems ?? existing.lineItems,
              input.taxPaise ?? existing.taxPaise,
            )
          : {
              lineItems: existing.lineItems,
              subtotalPaise: existing.subtotalPaise,
              taxPaise: existing.taxPaise,
              totalPaise: existing.totalPaise,
            };

      const nowIso = new Date().toISOString();
      const next: InvoiceDoc = {
        ...existing,
        invoiceNumber: input.invoiceNumber ?? existing.invoiceNumber,
        billingPeriodStart: nextPeriodStart,
        billingPeriodEnd: nextPeriodEnd,
        lineItems: nextTotals.lineItems,
        subtotalPaise: nextTotals.subtotalPaise,
        taxPaise: nextTotals.taxPaise,
        totalPaise: nextTotals.totalPaise,
        outstandingPaise: nextTotals.totalPaise - existing.paidPaise,
        status: input.status ?? existing.status,
        updatedAt: nowIso,
      };

      if (input.dueAt === null) {
        delete next.dueAt;
      } else if (input.dueAt) {
        next.dueAt = input.dueAt;
      }
      if (input.invoiceFileId === null) {
        delete next.invoiceFileId;
      } else if (input.invoiceFileId) {
        next.invoiceFileId = input.invoiceFileId;
      }
      if (input.notes === null) {
        delete next.notes;
      } else if (input.notes !== undefined) {
        next.notes = input.notes;
      }

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invoice",
        entityId: invoiceId,
        action: input.status === "CANCELLED" ? "INVOICE_CANCELLED" : "INVOICE_UPDATED",
        before: { status: existing.status, totalPaise: existing.totalPaise },
        after: { status: next.status, totalPaise: next.totalPaise },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const ref = orgSubDoc("invoices", invoiceId, ctx.orgId);

    const db = getAdminDb();
    const paymentsSnap = await orgCollection("payments", ctx.orgId)
      .where("invoiceId", "==", invoiceId)
      .get();

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Invoice not found.");
      }

      const existing = snap.data() as InvoiceDoc;
      assertPermission(ctx.member, "invoices", "delete", existing.brandId);

      for (const pDoc of paymentsSnap.docs) {
        tx.delete(pDoc.ref);
      }
      tx.delete(ref);

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invoice",
        entityId: invoiceId,
        action: "INVOICE_DELETED",
        before: {
          invoiceNumber: existing.invoiceNumber,
          brandName: existing.brandName,
          totalPaise: existing.totalPaise,
          status: existing.status,
          deletedPayments: paymentsSnap.size,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok({ id: invoiceId, deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
