import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createExpenseSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { CURRENT_SCHEMA_VERSION, type ExpenseDoc, type MemberDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "expenses", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const category = sp.get("category");
    const status = sp.get("status");
    const from = sp.get("from");
    const to = sp.get("to");

    let query = orgCollection("expenses", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let expenses = snap.docs.map((d) => d.data() as ExpenseDoc);

    expenses = expenses.filter((e) => {
      if (category && e.category !== category) return false;
      if (status && e.status !== status) return false;
      if (from && e.incurredAt < from) return false;
      if (to && e.incurredAt > to) return false;
      return true;
    });

    expenses.sort((a, b) => b.incurredAt.localeCompare(a.incurredAt));
    return okList(expenses);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createExpenseSchema.parse(await req.json());
    assertPermission(ctx.member, "expenses", "create", input.brandId);

    const dupSnap = await orgCollection("expenses", ctx.orgId)
      .where("expenseCode", "==", input.expenseCode)
      .limit(1)
      .get();
    if (!dupSnap.empty) {
      throw new AppError(409, "CONFLICT", `Expense code ${input.expenseCode} already exists.`);
    }

    let brandName: string | undefined;
    if (input.brandId) {
      const brand = await requireBrandInOrg(input.brandId, ctx.orgId);
      brandName = brand.name;
    }

    let paidByName: string | undefined;
    const paidById = input.paidById ?? (input.status === "PAID" ? ctx.uid : undefined);
    if (paidById) {
      const mSnap = await orgSubDoc("members", paidById, ctx.orgId).get();
      paidByName = mSnap.exists ? (mSnap.data() as MemberDoc).displayName : ctx.member.displayName;
    }

    const ref = orgCollection("expenses", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const doc: ExpenseDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      expenseCode: input.expenseCode,
      category: input.category,
      vendorOrPayee: input.vendorOrPayee,
      description: input.description,
      incurredAt: input.incurredAt,
      amountPaise: input.amountPaise,
      currency: input.currency,
      paymentMethod: input.paymentMethod,
      status: input.status,
      ...(paidById ? { paidById, paidByName } : {}),
      ...(input.status === "PAID" ? { paidAt: input.paidAt ?? nowIso } : input.paidAt ? { paidAt: input.paidAt } : {}),
      ...(input.receiptFileId ? { receiptFileId: input.receiptFileId } : {}),
      ...(input.brandId ? { brandId: input.brandId, brandName } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
      createdById: ctx.uid,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, doc);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "expense",
        entityId: doc.id,
        action: "EXPENSE_CREATED",
        after: {
          expenseCode: doc.expenseCode,
          category: doc.category,
          amountPaise: doc.amountPaise,
          status: doc.status,
          brandId: doc.brandId ?? null,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(doc, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
