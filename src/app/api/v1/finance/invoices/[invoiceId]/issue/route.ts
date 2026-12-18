import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { issueInvoiceSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { InvoiceDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { invoiceId } = await context.params;
    const input = issueInvoiceSchema.parse(await req.json());
    const ref = orgSubDoc("invoices", invoiceId, ctx.orgId);

    const issued = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Invoice not found.");
      }

      const existing = snap.data() as InvoiceDoc;
      assertPermission(ctx.member, "invoices", "update", existing.brandId);

      if (existing.status !== "DRAFT") {
        throw new AppError(
          409,
          "CONFLICT",
          `Only DRAFT invoices can be issued (current status: ${existing.status}).`,
        );
      }

      if (existing.totalPaise <= 0) {
        throw new AppError(422, "VALIDATION_ERROR", "Cannot issue an invoice with zero total.");
      }

      const nowIso = new Date().toISOString();
      const issuedAt = input.issuedAt ?? nowIso;

      const next: InvoiceDoc = {
        ...existing,
        status: "ISSUED",
        issuedAt,
        dueAt: input.dueAt,
        ...(input.invoiceFileId ? { invoiceFileId: input.invoiceFileId } : {}),
        updatedAt: nowIso,
      };

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invoice",
        entityId: invoiceId,
        action: "INVOICE_ISSUED",
        before: { status: existing.status },
        after: {
          status: "ISSUED",
          issuedAt,
          dueAt: input.dueAt,
          totalPaise: existing.totalPaise,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(issued);
  } catch (err) {
    return handleApiError(err);
  }
}
