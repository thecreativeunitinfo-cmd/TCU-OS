import "server-only";

import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import { calculateInvoiceTotals } from "@/lib/money/paise";
import {
  CURRENT_SCHEMA_VERSION,
  type BrandContactDoc,
  type BrandDoc,
  type ContentType,
  type DeliverableCountingRule,
  type DeliverablePlanDoc,
  type InvoiceDoc,
} from "@/types/domain";

export type RolloverMode = "plans" | "invoices" | "both";

export interface MonthlyRolloverResult {
  month: string;
  periodStart: string;
  periodEnd: string;
  mode: RolloverMode;
  dryRun: boolean;
  eligibleBrands: number;
  plansCreated: number;
  plansSkipped: number;
  invoicesCreated: number;
  invoicesSkipped: number;
  createdInvoiceNumbers: string[];
}

export function isValidYearMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

export function getMonthDateBounds(month: string): {
  periodStart: string;
  periodEnd: string;
  dueAt: string;
} {
  if (!isValidYearMonth(month)) {
    throw new Error(`Invalid month format "${month}". Expected YYYY-MM.`);
  }
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const periodStart = `${month}-01`;
  const periodEnd = `${month}-${String(lastDay).padStart(2, "0")}`;
  // Net-7 default due date (7th of the billing month)
  const dueAt = `${month}-07T23:59:59+05:30`;
  return { periodStart, periodEnd, dueAt };
}

export function buildAutoInvoiceNumber(month: string, sequence: number): string {
  const compact = month.replace("-", "");
  return `TCU-${compact}-${String(sequence).padStart(3, "0")}`;
}

export function isBrandEligibleForRetainerRollover(brand: BrandDoc): boolean {
  if (brand.status !== "ACTIVE") return false;
  if (brand.archivedAt) return false;
  return (brand.engagementType ?? "RETAINER") === "RETAINER";
}

const DEFAULT_STARTER_TARGETS: Partial<
  Record<ContentType, { targetCount: number; countingRule: DeliverableCountingRule }>
> = {
  REEL: { targetCount: 8, countingRule: "CREATIVE" },
  CAROUSEL: { targetCount: 4, countingRule: "CREATIVE" },
  STORY: { targetCount: 12, countingRule: "CREATIVE" },
  STATIC_POST: { targetCount: 4, countingRule: "CREATIVE" },
};

export async function runMonthlyRollover(params: {
  orgId: string;
  month: string;
  actorUserId: string;
  mode?: RolloverMode;
  dryRun?: boolean;
}): Promise<MonthlyRolloverResult> {
  const mode = params.mode ?? "both";
  const dryRun = Boolean(params.dryRun);
  const { periodStart, periodEnd, dueAt } = getMonthDateBounds(params.month);
  const nowIso = new Date().toISOString();

  const [brandSnap, planSnap, invoiceSnap, contactSnap] = await Promise.all([
    orgCollection("brands", params.orgId).get(),
    orgCollection("deliverablePlans", params.orgId).get(),
    orgCollection("invoices", params.orgId).get(),
    orgCollection("brandContacts", params.orgId).get(),
  ]);

  const brands = brandSnap.docs
    .map((d) => d.data() as BrandDoc)
    .filter(isBrandEligibleForRetainerRollover)
    .sort((a, b) => a.name.localeCompare(b.name));

  const allPlans = planSnap.docs.map((d) => d.data() as DeliverablePlanDoc);
  const allInvoices = invoiceSnap.docs.map((d) => d.data() as InvoiceDoc);
  const allContacts = contactSnap.docs.map((d) => d.data() as BrandContactDoc);

  const existingPlanKeys = new Set(allPlans.map((p) => `${p.brandId}_${p.periodStart}`));
  const existingInvoiceKeys = new Set(
    allInvoices
      .filter((inv) => inv.status !== "CANCELLED")
      .map((inv) => `${inv.brandId}_${inv.billingPeriodStart}`),
  );
  const existingInvoiceNumbers = new Set(allInvoices.map((inv) => inv.invoiceNumber));

  let plansCreated = 0;
  let plansSkipped = 0;
  let invoicesCreated = 0;
  let invoicesSkipped = 0;
  const createdInvoiceNumbers: string[] = [];
  let seq = 1;

  const db = getAdminDb();

  for (const brand of brands) {
    if (mode === "plans" || mode === "both") {
      const planKey = `${brand.id}_${periodStart}`;
      if (existingPlanKeys.has(planKey)) {
        plansSkipped += 1;
      } else {
        const previousPlan = allPlans
          .filter((p) => p.brandId === brand.id)
          .sort((a, b) => b.periodStart.localeCompare(a.periodStart))[0];

        const targets = previousPlan?.targets ?? DEFAULT_STARTER_TARGETS;

        if (!dryRun) {
          const planRef = orgCollection("deliverablePlans", params.orgId).doc(
            `${brand.id}_${params.month}`,
          );
          const planDoc: DeliverablePlanDoc = {
            id: planRef.id,
            organizationId: params.orgId,
            brandId: brand.id,
            brandName: brand.name,
            periodStart,
            periodEnd,
            status: "ACTIVE",
            targets,
            schemaVersion: CURRENT_SCHEMA_VERSION,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          await db.runTransaction(async (tx) => {
            tx.set(planRef, planDoc);
            await recordAuditEvent({
              actorUserId: params.actorUserId,
              entityType: "deliverablePlan",
              entityId: planRef.id,
              action: "DELIVERABLE_PLAN_AUTO_GENERATED",
              after: { brandId: brand.id, month: params.month, periodStart, periodEnd },
              orgId: params.orgId,
              transaction: tx,
            });
          });
        }

        existingPlanKeys.add(planKey);
        plansCreated += 1;
      }
    }

    if (mode === "invoices" || mode === "both") {
      const invKey = `${brand.id}_${periodStart}`;
      if (existingInvoiceKeys.has(invKey) || !brand.monthlyFeePaise || brand.monthlyFeePaise <= 0) {
        invoicesSkipped += 1;
      } else {
        while (existingInvoiceNumbers.has(buildAutoInvoiceNumber(params.month, seq))) {
          seq += 1;
        }
        const invoiceNumber = buildAutoInvoiceNumber(params.month, seq);
        seq += 1;
        existingInvoiceNumbers.add(invoiceNumber);

        const primaryContact = allContacts
          .filter((c) => c.brandId === brand.id)
          .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)))[0];

        const rawLineItems = [
          {
            description: `${brand.packageName ?? "Monthly Retainer"} Services (${periodStart} to ${periodEnd})`,
            quantity: 1,
            unitAmountPaise: brand.monthlyFeePaise,
          },
        ];
        const totals = calculateInvoiceTotals(rawLineItems, 0);

        if (!dryRun) {
          const invRef = orgCollection("invoices", params.orgId).doc();
          const invoiceDoc: InvoiceDoc = {
            id: invRef.id,
            organizationId: params.orgId,
            brandId: brand.id,
            brandName: brand.name,
            ...(primaryContact?.name ? { clientContactName: primaryContact.name } : {}),
            invoiceNumber,
            billingPeriodStart: periodStart,
            billingPeriodEnd: periodEnd,
            dueAt,
            currency: brand.currency || "INR",
            lineItems: totals.lineItems,
            subtotalPaise: totals.subtotalPaise,
            taxPaise: totals.taxPaise,
            totalPaise: totals.totalPaise,
            paidPaise: 0,
            outstandingPaise: totals.totalPaise,
            status: "DRAFT",
            createdById: params.actorUserId,
            schemaVersion: CURRENT_SCHEMA_VERSION,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          await db.runTransaction(async (tx) => {
            tx.set(invRef, invoiceDoc);
            await recordAuditEvent({
              actorUserId: params.actorUserId,
              entityType: "invoice",
              entityId: invRef.id,
              action: "INVOICE_AUTO_GENERATED",
              after: {
                brandId: brand.id,
                invoiceNumber,
                month: params.month,
                totalPaise: totals.totalPaise,
              },
              orgId: params.orgId,
              transaction: tx,
            });
          });
        }

        existingInvoiceKeys.add(invKey);
        createdInvoiceNumbers.push(invoiceNumber);
        invoicesCreated += 1;
      }
    }
  }

  return {
    month: params.month,
    periodStart,
    periodEnd,
    mode,
    dryRun,
    eligibleBrands: brands.length,
    plansCreated,
    plansSkipped,
    invoicesCreated,
    invoicesSkipped,
    createdInvoiceNumbers,
  };
}
