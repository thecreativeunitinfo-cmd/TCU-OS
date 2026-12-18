import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { calculateInvoiceTotals } from "@/lib/money/paise";
import { createInvoiceSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { isInvoicePastDue } from "@/features/finance/services/finance";
import { CURRENT_SCHEMA_VERSION, type BrandContactDoc, type InvoiceDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "invoices", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const status = sp.get("status");
    const overdueOnly = sp.get("overdueOnly") === "true";

    let query = orgCollection("invoices", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "invoices", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let invoices = snap.docs.map((d) => d.data() as InvoiceDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      invoices = invoices.filter((inv) => allowed.has(inv.brandId));
    }

    const now = new Date();
    invoices = invoices.filter((inv) => {
      if (status && inv.status !== status) return false;
      if (overdueOnly && inv.status !== "OVERDUE" && !isInvoicePastDue(inv, now)) return false;
      return true;
    });

    invoices.sort((a, b) => b.billingPeriodStart.localeCompare(a.billingPeriodStart) || b.createdAt.localeCompare(a.createdAt));
    return okList(invoices);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createInvoiceSchema.parse(await req.json());
    assertPermission(ctx.member, "invoices", "create", input.brandId);

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);

    const dupSnap = await orgCollection("invoices", ctx.orgId)
      .where("invoiceNumber", "==", input.invoiceNumber)
      .limit(1)
      .get();
    if (!dupSnap.empty) {
      throw new AppError(409, "CONFLICT", `Invoice number ${input.invoiceNumber} already exists.`);
    }

    let clientContactName = input.clientContactName?.trim();
    if (!clientContactName) {
      const contactSnap = await orgCollection("brandContacts", ctx.orgId)
        .where("brandId", "==", brand.id)
        .get();
      const contacts = contactSnap.docs.map((d) => d.data() as BrandContactDoc);
      const primary = contacts.find((c) => c.isPrimary) ?? contacts[0];
      clientContactName = primary?.name;
    }

    const totals = calculateInvoiceTotals(input.lineItems, input.taxPaise);
    const ref = orgCollection("invoices", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const doc: InvoiceDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      brandId: brand.id,
      brandName: brand.name,
      ...(clientContactName ? { clientContactName } : {}),
      invoiceNumber: input.invoiceNumber,
      billingPeriodStart: input.billingPeriodStart,
      billingPeriodEnd: input.billingPeriodEnd,
      ...(input.dueAt ? { dueAt: input.dueAt } : {}),
      ...(input.paymentTerms ? { paymentTerms: input.paymentTerms } : {}),
      ...(input.taxLabel ? { taxLabel: input.taxLabel } : {}),
      currency: input.currency,
      lineItems: totals.lineItems,
      subtotalPaise: totals.subtotalPaise,
      taxPaise: totals.taxPaise,
      totalPaise: totals.totalPaise,
      paidPaise: 0,
      outstandingPaise: totals.totalPaise,
      status: "DRAFT",
      ...(input.invoiceFileId ? { invoiceFileId: input.invoiceFileId } : {}),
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
        entityType: "invoice",
        entityId: doc.id,
        action: "INVOICE_CREATED",
        after: {
          brandId: doc.brandId,
          invoiceNumber: doc.invoiceNumber,
          totalPaise: doc.totalPaise,
          currency: doc.currency,
          status: doc.status,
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
