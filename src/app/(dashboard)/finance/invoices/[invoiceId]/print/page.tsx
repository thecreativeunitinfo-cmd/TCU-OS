import { notFound } from "next/navigation";
import { InvoicePrintClient } from "@/components/features/finance/InvoicePrintClient";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import type { BrandDoc, InvoiceDoc, OrganizationDoc, PaymentDoc } from "@/types/domain";

export default async function InvoicePrintPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const ctx = await requireSession();
  const { invoiceId } = await params;

  let invoice: InvoiceDoc | null = null;
  let brand: BrandDoc | null = null;
  let organization: OrganizationDoc | null = null;
  let payments: PaymentDoc[] = [];

  try {
    const invSnap = await orgSubDoc("invoices", invoiceId, ctx.orgId).get();
    if (!invSnap.exists) {
      notFound();
    }
    invoice = invSnap.data() as InvoiceDoc;
    assertPermission(ctx.member, "invoices", "read", invoice.brandId);

    const [brandSnap, settingsSnap, paySnap] = await Promise.all([
      orgSubDoc("brands", invoice.brandId, ctx.orgId).get(),
      orgSubDoc("settings", "general", ctx.orgId).get(),
      orgCollection("payments", ctx.orgId).where("invoiceId", "==", invoiceId).get(),
    ]);

    brand = brandSnap.exists ? (brandSnap.data() as BrandDoc) : null;
    organization = settingsSnap.exists ? (settingsSnap.data() as OrganizationDoc) : null;
    payments = paySnap.docs
      .map((d) => d.data() as PaymentDoc)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
    notFound();
  }

  return (
    <InvoicePrintClient
      invoice={invoice}
      brand={brand}
      organization={organization}
      payments={payments}
    />
  );
}
