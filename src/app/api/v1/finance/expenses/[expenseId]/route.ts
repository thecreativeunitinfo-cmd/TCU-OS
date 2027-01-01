import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateExpenseSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { BrandDoc, ExpenseDoc, MemberDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ expenseId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { expenseId } = await context.params;
    const snap = await orgSubDoc("expenses", expenseId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Expense not found.");
    }

    const expense = snap.data() as ExpenseDoc;
    assertPermission(ctx.member, "expenses", "read", expense.brandId);
    return ok(expense);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ expenseId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { expenseId } = await context.params;
    const input = updateExpenseSchema.parse(await req.json());
    const ref = orgSubDoc("expenses", expenseId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Expense not found.");
      }

      const existing = snap.data() as ExpenseDoc;
      assertPermission(ctx.member, "expenses", "update", existing.brandId);

      let nextBrandId = existing.brandId;
      let nextBrandName = existing.brandName;
      if (input.brandId === null) {
        nextBrandId = undefined;
        nextBrandName = undefined;
      } else if (input.brandId && input.brandId !== existing.brandId) {
        const bSnap = await tx.get(orgSubDoc("brands", input.brandId, ctx.orgId));
        if (!bSnap.exists) {
          throw new AppError(422, "VALIDATION_ERROR", "Attributed brand not found.");
        }
        nextBrandId = input.brandId;
        nextBrandName = (bSnap.data() as BrandDoc).name;
      }

      let nextPaidById = existing.paidById;
      let nextPaidByName = existing.paidByName;
      if (input.paidById === null) {
        nextPaidById = undefined;
        nextPaidByName = undefined;
      } else if (input.paidById && input.paidById !== existing.paidById) {
        const mSnap = await tx.get(orgSubDoc("members", input.paidById, ctx.orgId));
        nextPaidById = input.paidById;
        nextPaidByName = mSnap.exists ? (mSnap.data() as MemberDoc).displayName : input.paidById;
      } else if (input.status === "PAID" && !nextPaidById) {
        nextPaidById = ctx.uid;
        nextPaidByName = ctx.member.displayName;
      }

      const nowIso = new Date().toISOString();
      const nextStatus = input.status ?? existing.status;

      const next: ExpenseDoc = {
        ...existing,
        category: input.category ?? existing.category,
        vendorOrPayee: input.vendorOrPayee ?? existing.vendorOrPayee,
        description: input.description ?? existing.description,
        incurredAt: input.incurredAt ?? existing.incurredAt,
        amountPaise: input.amountPaise ?? existing.amountPaise,
        paymentMethod: input.paymentMethod ?? existing.paymentMethod,
        status: nextStatus,
        updatedAt: nowIso,
      };

      if (nextBrandId) {
        next.brandId = nextBrandId;
        next.brandName = nextBrandName;
      } else {
        delete next.brandId;
        delete next.brandName;
      }

      if (nextPaidById) {
        next.paidById = nextPaidById;
        next.paidByName = nextPaidByName;
      } else {
        delete next.paidById;
        delete next.paidByName;
      }

      if (input.paidAt === null) {
        delete next.paidAt;
      } else if (input.paidAt) {
        next.paidAt = input.paidAt;
      } else if (nextStatus === "PAID" && !next.paidAt) {
        next.paidAt = nowIso;
      }

      if (input.receiptFileId === null) {
        delete next.receiptFileId;
      } else if (input.receiptFileId) {
        next.receiptFileId = input.receiptFileId;
      }

      if (input.notes === null) {
        delete next.notes;
      } else if (input.notes !== undefined) {
        next.notes = input.notes;
      }

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "expense",
        entityId: expenseId,
        action: "EXPENSE_UPDATED",
        before: { status: existing.status, amountPaise: existing.amountPaise },
        after: { status: next.status, amountPaise: next.amountPaise },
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
  context: { params: Promise<{ expenseId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { expenseId } = await context.params;
    const ref = orgSubDoc("expenses", expenseId, ctx.orgId);

    await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Expense not found.");
      }

      const existing = snap.data() as ExpenseDoc;
      assertPermission(ctx.member, "expenses", "delete", existing.brandId);

      tx.delete(ref);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "expense",
        entityId: expenseId,
        action: "EXPENSE_DELETED",
        before: {
          vendorOrPayee: existing.vendorOrPayee,
          description: existing.description,
          amountPaise: existing.amountPaise,
          status: existing.status,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok({ id: expenseId, deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
