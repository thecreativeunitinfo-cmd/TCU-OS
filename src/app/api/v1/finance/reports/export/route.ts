import { NextRequest, NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/api/response";
import { formatDateTimeInZone, getTodayIsoDate } from "@/lib/dates/ist";
import { formatMoneyFromPaise } from "@/lib/money/paise";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import {
  buildContentPerformanceRows,
  buildDeliverablesReportRows,
  formatCsvReport,
} from "@/features/reports/services/reporting";
import { computeTeamWorkload } from "@/features/tasks/services/task-workload";
import {
  DEFAULT_TIMEZONE,
  type BrandDoc,
  type ContentItemDoc,
  type DeliverablePlanDoc,
  type ExpenseDoc,
  type InvoiceDoc,
  type MemberDoc,
  type Platform,
  type ProductionTaskDoc,
  type PublicationDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const sp = req.nextUrl.searchParams;
    const type = sp.get("type") ?? "deliverables";
    const brandId = sp.get("brandId") || undefined;
    const periodKey = sp.get("period") || getTodayIsoDate().slice(0, 7);
    const platform = (sp.get("platform") as Platform | null) || undefined;
    const fromIso = sp.get("from") || undefined;
    const toIso = sp.get("to") || undefined;

    const scope = assertPermission(ctx.member, "reports", "read", brandId);
    const allowedBrands = new Set(ctx.member.assignedBrandIds);

    const [brandSnap, planSnap, contentSnap, pubSnap, taskSnap, memberSnap] = await Promise.all([
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      orgCollection("deliverablePlans", ctx.orgId).get(),
      orgCollection("contentItems", ctx.orgId).get(),
      orgCollection("publications", ctx.orgId).get(),
      orgCollection("productionTasks", ctx.orgId).get(),
      orgCollection("members", ctx.orgId).get(),
    ]);

    let brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    let plans = planSnap.docs.map((d) => d.data() as DeliverablePlanDoc);
    let contentItems = contentSnap.docs.map((d) => d.data() as ContentItemDoc);
    let publications = pubSnap.docs.map((d) => d.data() as PublicationDoc);
    let tasks = taskSnap.docs.map((d) => d.data() as ProductionTaskDoc);
    const members = memberSnap.docs.map((d) => d.data() as MemberDoc);

    if (scope === "assigned") {
      brands = brands.filter((b) => allowedBrands.has(b.id));
      plans = plans.filter((p) => allowedBrands.has(p.brandId));
      contentItems = contentItems.filter((c) => allowedBrands.has(c.brandId));
      publications = publications.filter((p) => allowedBrands.has(p.brandId));
      tasks = tasks.filter(
        (t) => t.assigneeId === ctx.uid || (t.brandId ? allowedBrands.has(t.brandId) : false),
      );
    }

    const now = new Date();
    const generatedAtDisplay = formatDateTimeInZone(now, DEFAULT_TIMEZONE);
    let csv = "";
    let filename = `tcu-${type}-${getTodayIsoDate()}.csv`;

    if (type === "deliverables") {
      const rows = buildDeliverablesReportRows({
        brands,
        plans,
        contentItems,
        publications,
        brandId,
        periodKey,
      });
      csv = formatCsvReport({
        reportTitle: `Deliverables Reconciliation (${periodKey})`,
        generatedAtDisplay,
        timezone: DEFAULT_TIMEZONE,
        headers: [
          "Brand Code",
          "Brand Name",
          "Period Start",
          "Period End",
          "Content Type",
          "Counting Rule",
          "Target",
          "Planned",
          "In Production",
          "In Review",
          "Approved",
          "Delivered",
          "Remaining",
          "Completion %",
          "At Risk",
        ],
        rows: rows.map((r) => [
          r.brandCode,
          r.brandName,
          r.periodStart,
          r.periodEnd,
          r.contentType,
          r.countingRule,
          r.target,
          r.planned,
          r.inProduction,
          r.inReview,
          r.approved,
          r.delivered,
          r.remaining,
          r.completionPercent,
          r.atRisk ? "YES" : "NO",
        ]),
      });
      filename = `tcu-deliverables-${periodKey}.csv`;
    } else if (type === "content-performance") {
      const rows = buildContentPerformanceRows({
        brands,
        publications,
        brandId,
        platform,
        fromIso,
        toIso,
      });
      csv = formatCsvReport({
        reportTitle: "Content Performance",
        generatedAtDisplay,
        timezone: DEFAULT_TIMEZONE,
        headers: [
          "Brand Code",
          "Brand Name",
          "Content Title",
          "Platform",
          "Published At (UTC ISO)",
          "Post URL",
          "Reach",
          "Views",
          "Likes",
          "Comments",
          "Shares",
          "Saves",
          "TCU Engagement Rate %",
        ],
        rows: rows.map((r) => [
          r.brandCode,
          r.brandName,
          r.contentTitle,
          r.platform,
          r.publishedAt,
          r.postUrl,
          r.reach ?? "",
          r.views ?? "",
          r.likes ?? "",
          r.comments ?? "",
          r.shares ?? "",
          r.saves ?? "",
          r.engagementRatePercent ?? "",
        ]),
      });
    } else if (type === "team-workload") {
      const filteredTasks = brandId ? tasks.filter((t) => t.brandId === brandId) : tasks;
      const rows = computeTeamWorkload({ members, tasks: filteredTasks, now });
      csv = formatCsvReport({
        reportTitle: "Team Workload",
        generatedAtDisplay,
        timezone: DEFAULT_TIMEZONE,
        headers: [
          "Member",
          "Role",
          "Open Tasks",
          "Blocked Tasks",
          "Overdue Tasks",
          "Due Next 7 Days",
          "Completed Tasks",
          "Estimated Open Minutes",
        ],
        rows: rows.map((r) => [
          r.displayName,
          r.role,
          r.openTasks,
          r.blockedTasks,
          r.overdueTasks,
          r.dueNext7Days,
          r.completedTasks,
          r.estimatedMinutesOpen,
        ]),
      });
    } else if (type === "receivables") {
      const invScope = assertPermission(ctx.member, "invoices", "read", brandId);
      const invSnap = await orgCollection("invoices", ctx.orgId).get();
      let invoices = invSnap.docs.map((d) => d.data() as InvoiceDoc);
      if (invScope === "assigned") {
        invoices = invoices.filter((inv) => allowedBrands.has(inv.brandId));
      }
      if (brandId) {
        invoices = invoices.filter((inv) => inv.brandId === brandId);
      }
      invoices.sort((a, b) => b.billingPeriodStart.localeCompare(a.billingPeriodStart));
      csv = formatCsvReport({
        reportTitle: "Client Invoices & Receivables",
        generatedAtDisplay,
        timezone: DEFAULT_TIMEZONE,
        headers: [
          "Invoice Number",
          "Brand",
          "Billing Start",
          "Billing End",
          "Status",
          "Currency",
          "Subtotal",
          "Tax",
          "Total",
          "Paid",
          "Outstanding",
          "Due At",
        ],
        rows: invoices.map((inv) => [
          inv.invoiceNumber,
          inv.brandName,
          inv.billingPeriodStart,
          inv.billingPeriodEnd,
          inv.status,
          inv.currency,
          formatMoneyFromPaise(inv.subtotalPaise, inv.currency),
          formatMoneyFromPaise(inv.taxPaise, inv.currency),
          formatMoneyFromPaise(inv.totalPaise, inv.currency),
          formatMoneyFromPaise(inv.paidPaise, inv.currency),
          formatMoneyFromPaise(inv.outstandingPaise, inv.currency),
          inv.dueAt ?? "",
        ]),
      });
    } else if (type === "expenses") {
      const expScope = assertPermission(ctx.member, "expenses", "read", brandId);
      const expSnap = await orgCollection("expenses", ctx.orgId).get();
      let expenses = expSnap.docs.map((d) => d.data() as ExpenseDoc);
      if (expScope === "assigned") {
        expenses = expenses.filter((e) => e.brandId && allowedBrands.has(e.brandId));
      }
      if (brandId) {
        expenses = expenses.filter((e) => e.brandId === brandId);
      }
      expenses.sort((a, b) => b.incurredAt.localeCompare(a.incurredAt));
      csv = formatCsvReport({
        reportTitle: "Internal Expenses Ledger",
        generatedAtDisplay,
        timezone: DEFAULT_TIMEZONE,
        headers: [
          "Expense Code",
          "Category",
          "Vendor / Payee",
          "Description",
          "Brand",
          "Incurred At",
          "Status",
          "Payment Method",
          "Currency",
          "Amount",
          "Paid By",
        ],
        rows: expenses.map((e) => [
          e.expenseCode,
          e.category,
          e.vendorOrPayee,
          e.description,
          e.brandName ?? "Agency Overhead",
          e.incurredAt,
          e.status,
          e.paymentMethod,
          e.currency,
          formatMoneyFromPaise(e.amountPaise, e.currency),
          e.paidByName ?? "",
        ]),
      });
    } else {
      throw new AppError(422, "VALIDATION_ERROR", `Unsupported CSV export type: ${type}`);
    }

    await recordAuditEvent({
      actorUserId: ctx.uid,
      entityType: "report",
      entityId: type,
      action: "REPORT_EXPORTED",
      after: {
        type,
        brandId: brandId ?? "ALL",
        periodKey,
      },
      orgId: ctx.orgId,
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
