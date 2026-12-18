import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { DetailPageSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { InvoiceDoc, PaymentDoc } from "@/types/domain";

const InvoiceDetailClient = nextDynamic(
  () =>
    import("@/features/finance/components/InvoiceDetailClient").then(
      (m) => m.InvoiceDetailClient,
    ),
  { loading: () => <DetailPageSkeleton /> },
);

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const ctx = await requireSession();
  const { invoiceId } = await params;

  let invoice: InvoiceDoc | null = null;
  let payments: PaymentDoc[] = [];

  try {
    const snap = await orgSubDoc("invoices", invoiceId, ctx.orgId).get();
    if (!snap.exists) {
      notFound();
    }
    invoice = snap.data() as InvoiceDoc;
    assertPermission(ctx.member, "invoices", "read", invoice.brandId);

    const paySnap = await orgCollection("payments", ctx.orgId)
      .where("invoiceId", "==", invoiceId)
      .get();
    payments = paySnap.docs
      .map((d) => d.data() as PaymentDoc)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
    notFound();
  }

  return (
    <InvoiceDetailClient
      invoice={invoice}
      payments={payments}
      canUpdate={canAccessRecord(ctx.member, "invoices", "update", invoice.brandId)}
    />
  );
}
