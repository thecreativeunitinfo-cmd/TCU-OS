import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import {
  computeFinanceSummary,
  reconcileInvoiceBalances,
  type FinanceSummaryMetrics,
  type InvoiceReconciliationResult,
} from "@/features/finance/services/finance";
import type { BrandDoc, ExpenseDoc, InvoiceDoc, PaymentDoc } from "@/types/domain";

const FinanceWorkspaceClient = nextDynamic(
  () =>
    import("@/features/finance/components/FinanceWorkspaceClient").then(
      (m) => m.FinanceWorkspaceClient,
    ),
  { loading: () => <WorkspaceListSkeleton kpis={6} /> },
);

export default async function FinancePage() {
  const ctx = await requireSession();
  const invScope = assertPermission(ctx.member, "invoices", "read");
  const canReadExpenses = canAccessRecord(ctx.member, "expenses", "read");

  let invoices: InvoiceDoc[] = [];
  let payments: PaymentDoc[] = [];
  let expenses: ExpenseDoc[] = [];
  let brands: BrandDoc[] = [];

  try {
    const [invSnap, paySnap, expSnap, brandSnap] = await Promise.all([
      orgCollection("invoices", ctx.orgId).get(),
      orgCollection("payments", ctx.orgId).get(),
      canReadExpenses ? orgCollection("expenses", ctx.orgId).get() : Promise.resolve(null),
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
    ]);

    invoices = invSnap.docs
      .map((d) => d.data() as InvoiceDoc)
      .sort((a, b) => b.billingPeriodStart.localeCompare(a.billingPeriodStart));
    payments = paySnap.docs
      .map((d) => d.data() as PaymentDoc)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
    expenses = expSnap
      ? expSnap.docs
          .map((d) => d.data() as ExpenseDoc)
          .sort((a, b) => b.incurredAt.localeCompare(a.incurredAt))
      : [];
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);

    if (invScope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      invoices = invoices.filter((i) => allowed.has(i.brandId));
      payments = payments.filter((p) => allowed.has(p.brandId));
      brands = brands.filter((b) => allowed.has(b.id));
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  const summary: FinanceSummaryMetrics = computeFinanceSummary({
    invoices,
    payments,
    expenses,
  });

  const reconciliations: InvoiceReconciliationResult[] = invoices.map((inv) =>
    reconcileInvoiceBalances({ invoice: inv, payments }),
  );

  return (
    <FinanceWorkspaceClient
      summary={summary}
      invoices={invoices}
      payments={payments}
      expenses={expenses}
      reconciliations={reconciliations}
      brands={brands}
      canCreateInvoice={canAccessRecord(ctx.member, "invoices", "create")}
      canUpdateInvoice={canAccessRecord(ctx.member, "invoices", "update")}
      canReadExpenses={canReadExpenses}
      canCreateExpense={canAccessRecord(ctx.member, "expenses", "create")}
      canUpdateExpense={canAccessRecord(ctx.member, "expenses", "update")}
    />
  );
}
