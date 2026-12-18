"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart2, Download, FileSpreadsheet, RefreshCw, Users } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { PageHeader } from "@/components/layout/PageHeader";
import type {
  ContentPerformanceRow,
  DeliverableReportRow,
} from "@/features/reports/services/reporting";
import type { MemberWorkloadRow } from "@/features/tasks/services/task-workload";
import { PLATFORMS, type BrandDoc, type Platform } from "@/types/domain";

type ReportTab = "deliverables" | "content-performance" | "team-workload";

export function ReportsWorkspaceClient({
  brands,
  defaultPeriodKey,
  deliverablesRows,
  performanceRows,
  workloadRows,
}: {
  brands: BrandDoc[];
  defaultPeriodKey: string;
  deliverablesRows: DeliverableReportRow[];
  performanceRows: ContentPerformanceRow[];
  workloadRows: MemberWorkloadRow[];
}) {
  const [tab, setTab] = useState<ReportTab>("deliverables");
  const [brandFilter, setBrandFilter] = useState("");
  const [periodKey, setPeriodKey] = useState(defaultPeriodKey);
  const [platformFilter, setPlatformFilter] = useState<"ALL" | Platform>("ALL");
  const [reconciling, setReconciling] = useState(false);
  const [reconcileNotice, setReconcileNotice] = useState<string | null>(null);

  const filteredDeliverables = useMemo(() => {
    return deliverablesRows.filter((r) => {
      if (brandFilter && r.brandId !== brandFilter) return false;
      if (periodKey) {
        const start = `${periodKey}-01`;
        const end = `${periodKey}-31`;
        if (r.periodEnd < start || r.periodStart > end) return false;
      }
      return true;
    });
  }, [deliverablesRows, brandFilter, periodKey]);

  const filteredPerformance = useMemo(() => {
    return performanceRows.filter((r) => {
      if (brandFilter && r.brandId !== brandFilter) return false;
      if (platformFilter !== "ALL" && r.platform !== platformFilter) return false;
      return true;
    });
  }, [performanceRows, brandFilter, platformFilter]);

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams({ type: tab });
    if (brandFilter) params.set("brandId", brandFilter);
    if (tab === "deliverables" && periodKey) params.set("period", periodKey);
    if (tab === "content-performance" && platformFilter !== "ALL") {
      params.set("platform", platformFilter);
    }
    return `/api/v1/finance/reports/export?${params.toString()}`;
  }, [tab, brandFilter, periodKey, platformFilter]);

  const summary = useMemo(() => {
    const targetSum = filteredDeliverables.reduce((s, r) => s + r.target, 0);
    const deliveredSum = filteredDeliverables.reduce((s, r) => s + r.delivered, 0);
    const totalReach = filteredPerformance.reduce((s, r) => s + (r.reach ?? 0), 0);
    const openTasks = workloadRows.reduce((s, r) => s + r.openTasks, 0);
    return { targetSum, deliveredSum, totalReach, openTasks };
  }, [filteredDeliverables, filteredPerformance, workloadRows]);

  async function handleReconcileSummaries() {
    setReconciling(true);
    setReconcileNotice(null);
    try {
      const res = await fetch(`/api/v1/dashboard/summary?period=${encodeURIComponent(periodKey)}`, {
        method: "POST",
      });
      if (!res.ok) {
        setReconcileNotice("Failed to rebuild summary read models.");
        return;
      }
      const p = (await res.json()) as { data?: { brandStatsCount?: number } };
      setReconcileNotice(
        `Reconciled dashboardSummaries & ${p.data?.brandStatsCount ?? 0} monthlyBrandStats docs for ${periodKey}.`,
      );
    } catch {
      setReconcileNotice("Network error triggering reconciliation.");
    } finally {
      setReconciling(false);
    }
  }

  const deliverableColumns: ColumnDef<DeliverableReportRow>[] = [
    {
      key: "brand",
      header: "Brand",
      render: (r) => (
        <Link href={`/brands/${r.brandId}`} className="font-medium text-[var(--tcu-blue)] hover:underline">
          {r.brandName}
        </Link>
      ),
    },
    {
      key: "type",
      header: "Type & Rule",
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold">{r.contentType}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{r.countingRule}</div>
        </div>
      ),
    },
    {
      key: "target",
      header: "Target",
      align: "right",
      render: (r) => <span className="font-semibold tabular-nums">{r.target}</span>,
    },
    {
      key: "delivered",
      header: "Delivered",
      align: "right",
      render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{r.delivered}</span>,
    },
    {
      key: "remaining",
      header: "Remaining",
      align: "right",
      render: (r) => <span className="tabular-nums">{r.remaining}</span>,
    },
    {
      key: "completion",
      header: "Completion",
      align: "right",
      render: (r) => (
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold tabular-nums ${
            r.atRisk ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {r.completionPercent}%
        </span>
      ),
    },
  ];

  const performanceColumns: ColumnDef<ContentPerformanceRow>[] = [
    {
      key: "post",
      header: "Published Content",
      render: (r) => (
        <div>
          <Link
            href={`/production/publishing/${r.publicationId}`}
            className="font-medium text-[var(--tcu-blue)] hover:underline"
          >
            {r.contentTitle}
          </Link>
          <div className="text-[11px] text-[var(--text-muted)]">
            {r.brandName}
          </div>
        </div>
      ),
    },
    {
      key: "platform",
      header: "Platform",
      render: (r) => (
        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px]">
          {r.platform}
        </span>
      ),
    },
    {
      key: "publishedAt",
      header: "Published",
      render: (r) => <DateTimeDisplay value={r.publishedAt} />,
    },
    {
      key: "reach",
      header: "Reach",
      align: "right",
      render: (r) => (
        <span className="tabular-nums">{r.reach != null ? r.reach.toLocaleString("en-IN") : "—"}</span>
      ),
    },
    {
      key: "views",
      header: "Views",
      align: "right",
      render: (r) => (
        <span className="tabular-nums">{r.views != null ? r.views.toLocaleString("en-IN") : "—"}</span>
      ),
    },
    {
      key: "er",
      header: "TCU ER %",
      align: "right",
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {r.engagementRatePercent != null ? `${r.engagementRatePercent}%` : "N/A"}
        </span>
      ),
    },
  ];

  const workloadColumns: ColumnDef<MemberWorkloadRow>[] = [
    {
      key: "member",
      header: "Team Member",
      render: (r) => (
        <div>
          <div className="font-medium text-[var(--text-primary)]">{r.displayName}</div>
          <div className="font-mono text-[11px] text-[var(--text-muted)]">{r.role}</div>
        </div>
      ),
    },
    { key: "open", header: "Open", align: "right", render: (r) => r.openTasks },
    { key: "blocked", header: "Blocked", align: "right", render: (r) => r.blockedTasks },
    {
      key: "overdue",
      header: "Overdue",
      align: "right",
      render: (r) => <span className="font-semibold text-rose-600">{r.overdueTasks}</span>,
    },
    { key: "next7", header: "Due 7d", align: "right", render: (r) => r.dueNext7Days },
    { key: "done", header: "Completed", align: "right", render: (r) => r.completedTasks },
    {
      key: "hours",
      header: "Est. Hours",
      align: "right",
      render: (r) => `${(r.estimatedMinutesOpen / 60).toFixed(1)}h`,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Canonical reconciliation across deliverable targets, published content performance, team workload, and auditable UTF-8 CSV exports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={reconciling}
              onClick={() => void handleReconcileSummaries()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reconciling ? "animate-spin" : ""}`} />
              Rebuild Read Models
            </button>
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
              Export CSV (UTF-8)
            </a>
          </div>
        }
      />

      {reconcileNotice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {reconcileNotice}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Monthly Target Units"
          value={String(summary.targetSum)}
          icon={<FileSpreadsheet className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Delivered Units"
          value={String(summary.deliveredSum)}
          icon={<BarChart2 className="h-4 w-4" />}
          accent="green"
        />
        <KpiCard
          label="Published Reach"
          value={summary.totalReach.toLocaleString("en-IN")}
          icon={<BarChart2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Open Production Tasks"
          value={String(summary.openTasks)}
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "deliverables", label: "Deliverables Reconciliation" },
              { id: "content-performance", label: "Content Performance" },
              { id: "team-workload", label: "Team Workload" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? "bg-[var(--tcu-navy)] text-white"
                  : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          {tab === "deliverables" ? (
            <input
              type="month"
              value={periodKey}
              onChange={(e) => setPeriodKey(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
            />
          ) : null}

          {tab === "content-performance" ? (
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as "ALL" | Platform)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Platforms</option>
              {PLATFORMS.map((pl) => (
                <option key={pl} value={pl}>
                  {pl}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {tab === "deliverables" ? (
        <DataTable
          rows={filteredDeliverables}
          columns={deliverableColumns}
          rowKey={(r) => `${r.brandId}-${r.periodStart}-${r.contentType}`}
          emptyTitle="No deliverable plans for this month"
          emptyDescription="Create a monthly deliverable plan on a Brand profile to track targets."
        />
      ) : null}

      {tab === "content-performance" ? (
        <DataTable
          rows={filteredPerformance}
          columns={performanceColumns}
          rowKey={(r) => r.publicationId}
          emptyTitle="No published posts found"
          emptyDescription="Mark posts as Published and log performance snapshots to populate analytics."
        />
      ) : null}

      {tab === "team-workload" ? (
        <DataTable
          rows={workloadRows}
          columns={workloadColumns}
          rowKey={(r) => r.uid}
          emptyTitle="No team workload data"
          emptyDescription="Assign production tasks to members to monitor workload."
        />
      ) : null}
    </div>
  );
}
