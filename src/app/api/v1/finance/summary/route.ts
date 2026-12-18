import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import {
  computeFinanceSummary,
  isInvoicePastDue,
  reconcileInvoiceBalances,
} from "@/features/finance/services/finance";
import type { ExpenseDoc, InvoiceDoc, PaymentDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const invScope = assertPermission(ctx.member, "invoices", "read");
    const canReadExpenses = canAccessRecord(ctx.member, "expenses", "read");

    const sp = req.nextUrl.searchParams;
    const fromIso = sp.get("from") || undefined;
    const toIso = sp.get("to") || undefined;

    const [invSnap, paySnap, expSnap] = await Promise.all([
      orgCollection("invoices", ctx.orgId).get(),
      orgCollection("payments", ctx.orgId).get(),
      canReadExpenses ? orgCollection("expenses", ctx.orgId).get() : Promise.resolve(null),
    ]);

    let invoices = invSnap.docs.map((d) => d.data() as InvoiceDoc);
    let payments = paySnap.docs.map((d) => d.data() as PaymentDoc);
    const expenses = expSnap ? expSnap.docs.map((d) => d.data() as ExpenseDoc) : [];

    if (invScope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      invoices = invoices.filter((i) => allowed.has(i.brandId));
      payments = payments.filter((p) => allowed.has(p.brandId));
    }

    const summary = computeFinanceSummary({
      invoices,
      payments,
      expenses,
      fromIso,
      toIso,
    });

    return ok({
      summary,
      includesExpenses: canReadExpenses,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "invoices", "update");

    const [invSnap, paySnap] = await Promise.all([
      orgCollection("invoices", ctx.orgId).get(),
      orgCollection("payments", ctx.orgId).get(),
    ]);

    const invoices = invSnap.docs.map((d) => d.data() as InvoiceDoc);
    const payments = paySnap.docs.map((d) => d.data() as PaymentDoc);
    const now = new Date();
    const nowIso = now.toISOString();

    const db = getAdminDb();
    const batch = db.batch();
    let markedOverdueCount = 0;

    for (const inv of invoices) {
      if (inv.status !== "OVERDUE" && isInvoicePastDue(inv, now)) {
        markedOverdueCount += 1;
        batch.update(orgSubDoc("invoices", inv.id, ctx.orgId), {
          status: "OVERDUE",
          updatedAt: nowIso,
        });
      }
    }

    if (markedOverdueCount > 0) {
      await batch.commit();
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invoice",
        entityId: "reconcile-overdue",
        action: "INVOICES_OVERDUE_SYNCED",
        after: { markedOverdueCount },
        orgId: ctx.orgId,
      });
    }

    const reconciliations = invoices.map((inv) =>
      reconcileInvoiceBalances({ invoice: inv, payments }),
    );
    const mismatches = reconciliations.filter((r) => !r.isBalanced);

    return ok({
      markedOverdueCount,
      checkedInvoices: invoices.length,
      mismatchCount: mismatches.length,
      mismatches,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
