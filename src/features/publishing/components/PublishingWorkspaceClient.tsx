"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  List,
  Plus,
  Send,
} from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  PLATFORMS,
  PUBLICATION_STATUSES,
  type BrandDoc,
  type ContentItemDoc,
  type Platform,
  type PublicationDoc,
  type PublicationStatus,
} from "@/types/domain";

const ModalDialog = nextDynamic(
  () => import("@/components/ui/ModalDialog").then((m) => m.ModalDialog),
  { ssr: false },
);

export function PublishingWorkspaceClient({
  initialPublications,
  brands,
  contents,
  canCreate,
  canUpdate,
  openNewByDefault = false,
}: {
  initialPublications: PublicationDoc[];
  brands: BrandDoc[];
  contents: ContentItemDoc[];
  canCreate: boolean;
  canUpdate: boolean;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<"agenda" | "table">("agenda");
  const [tab, setTab] = useState<"ALL" | "SCHEDULED" | "PUBLISHED">("ALL");
  const [brandFilter, setBrandFilter] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"ALL" | Platform>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PublicationStatus>("ALL");
  const [search, setSearch] = useState("");

  // Create/Schedule modal
  const [scheduleOpen, setScheduleOpen] = useState(openNewByDefault && canCreate);
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const [contentId, setContentId] = useState("");
  const [platform, setPlatform] = useState<Platform>("INSTAGRAM");
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [initialStatus, setInitialStatus] = useState<"DRAFT" | "SCHEDULED">("SCHEDULED");

  // Mark Published modal
  const [publishTarget, setPublishTarget] = useState<PublicationDoc | null>(null);
  const [publishedLocal, setPublishedLocal] = useState("");
  const [postUrl, setPostUrl] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const scheduled = initialPublications.filter((p) => p.status === "SCHEDULED").length;
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const publishedThisMonth = initialPublications.filter(
      (p) => p.status === "PUBLISHED" && (p.publishedAt ?? "").startsWith(monthPrefix),
    ).length;
    const missedOrDraft = initialPublications.filter(
      (p) => p.status === "MISSED" || p.status === "DRAFT",
    ).length;
    const totalReach = initialPublications.reduce(
      (sum, p) => sum + (p.latestMetrics?.reach ?? 0),
      0,
    );
    return { scheduled, publishedThisMonth, missedOrDraft, totalReach };
  }, [initialPublications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialPublications.filter((p) => {
      if (tab === "SCHEDULED" && p.status !== "SCHEDULED") return false;
      if (tab === "PUBLISHED" && p.status !== "PUBLISHED") return false;
      if (brandFilter && p.brandId !== brandFilter) return false;
      if (platformFilter !== "ALL" && p.platform !== platformFilter) return false;
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.contentTitle.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q)
      );
    });
  }, [initialPublications, tab, brandFilter, platformFilter, statusFilter, search]);

  const agendaGroups = useMemo(() => {
    const map = new Map<string, PublicationDoc[]>();
    for (const p of filtered) {
      const dateKey = (p.publishedAt ?? p.scheduledAt ?? p.createdAt).slice(0, 10);
      const list = map.get(dateKey) ?? [];
      list.push(p);
      map.set(dateKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const availableContents = useMemo(() => {
    return contents.filter(
      (c) =>
        (!brandId || c.brandId === brandId) &&
        !c.archivedAt &&
        c.workflowStatus !== "CANCELLED",
    );
  }, [contents, brandId]);

  async function handleScheduleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/production/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          contentId,
          platform,
          status: initialStatus,
          ...(scheduledLocal ? { scheduledAt: new Date(scheduledLocal).toISOString() } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to create publication placement.");
        return;
      }

      setScheduleOpen(false);
      setContentId("");
      setScheduledLocal("");
      router.refresh();
    } catch {
      setError("Network error scheduling publication.");
    } finally {
      setSubmitting(false);
    }
  }

  function openMarkPublished(pub: PublicationDoc) {
    setPublishTarget(pub);
    const localNow = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
    setPublishedLocal(localNow);
    setPostUrl(pub.postUrl ?? "");
    setError(null);
  }

  async function handleMarkPublished(e: FormEvent) {
    e.preventDefault();
    if (!publishTarget) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/production/publications/${publishTarget.id}/mark-published`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishedAt: new Date(publishedLocal).toISOString(),
          postUrl: postUrl.trim(),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to mark post published.");
        return;
      }

      setPublishTarget(null);
      setPostUrl("");
      router.refresh();
    } catch {
      setError("Network error marking post published.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: ColumnDef<PublicationDoc>[] = [
    {
      key: "content",
      header: "Content & Brand",
      render: (p) => (
        <div>
          <Link
            href={`/production/publishing/${p.id}`}
            className="font-medium text-[var(--tcu-blue)] hover:underline"
          >
            {p.contentTitle}
          </Link>
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">{p.brandName}</div>
        </div>
      ),
    },
    {
      key: "platform",
      header: "Platform",
      render: (p) => (
        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium">
          {p.platform}
        </span>
      ),
    },
    {
      key: "timing",
      header: "Scheduled / Published",
      render: (p) => (
        <div className="text-xs">
          {p.status === "PUBLISHED" ? (
            <div>
              <span className="font-medium text-emerald-700">Published: </span>
              <DateTimeDisplay value={p.publishedAt} />
            </div>
          ) : (
            <div>
              <span className="text-[var(--text-muted)]">Scheduled: </span>
              <DateTimeDisplay value={p.scheduledAt} />
            </div>
          )}
        </div>
      ),
    },
    {
      key: "metrics",
      header: "Latest Metrics",
      render: (p) =>
        p.latestMetrics ? (
          <div className="text-xs tabular-nums">
            <div>Reach: {(p.latestMetrics.reach ?? 0).toLocaleString("en-IN")}</div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Views: {(p.latestMetrics.views ?? 0).toLocaleString("en-IN")}
              {p.latestMetrics.engagementRate != null
                ? ` · ER ${p.latestMetrics.engagementRate}%`
                : ""}
            </div>
          </div>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (p) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {p.postUrl ? (
            <a
              href={p.postUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--tcu-blue)] hover:bg-[var(--bg-subtle)]"
            >
              <ExternalLink className="h-3 w-3" />
              Post
            </a>
          ) : null}
          {canUpdate && p.status !== "PUBLISHED" && p.status !== "CANCELLED" ? (
            <button
              type="button"
              onClick={() => openMarkPublished(p)}
              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
            >
              Mark Published
            </button>
          ) : null}
          <Link
            href={`/production/publishing/${p.id}`}
            className="rounded border border-[var(--border-strong)] bg-white px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--bg-subtle)]"
          >
            {p.status === "PUBLISHED" ? "Metrics" : "Open"}
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Publishing Tracker"
        description="Maintain strict separation between scheduled placements and verified published URLs, with snapshotted platform insights."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white p-1">
              <button
                type="button"
                onClick={() => setView("agenda")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  view === "agenda"
                    ? "bg-[var(--tcu-navy)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setView("table")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  view === "table"
                    ? "bg-[var(--tcu-navy)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
            {canCreate ? (
              <button
                type="button"
                onClick={() => setScheduleOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-blue)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Schedule Post
              </button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Scheduled Placements"
          value={String(stats.scheduled)}
          icon={<Clock className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Published This Month"
          value={String(stats.publishedThisMonth)}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
        />
        <KpiCard
          label="Draft / Missed"
          value={String(stats.missedOrDraft)}
          icon={<Send className="h-4 w-4" />}
        />
        <KpiCard
          label="Captured Reach"
          value={stats.totalReach.toLocaleString("en-IN")}
          icon={<BarChart2 className="h-4 w-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: "ALL", label: "All Placements" },
            { id: "SCHEDULED", label: `Scheduled Only (${stats.scheduled})` },
            { id: "PUBLISHED", label: "Published Only" },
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

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by content title, brand, or platform..."
      >
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value as "ALL" | Platform)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="ALL">All Platforms</option>
          {PLATFORMS.map((pl) => (
            <option key={pl} value={pl}>
              {pl}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | PublicationStatus)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="ALL">All Statuses</option>
          {PUBLICATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </FilterBar>

      {view === "agenda" ? (
        agendaGroups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              No publication placements match
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Schedule an approved content placement or adjust filters above.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {agendaGroups.map(([dateKey, items]) => (
              <div
                key={dateKey}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs"
              >
                <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-bold text-[var(--tcu-navy)]">
                  {dateKey}
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {items.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/production/publishing/${p.id}`}
                            className="text-sm font-semibold text-[var(--tcu-blue)] hover:underline"
                          >
                            {p.contentTitle}
                          </Link>
                          <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
                            {p.platform}
                          </span>
                          <StatusBadge status={p.status} />
                        </div>
                        <div className="mt-1 text-xs text-[var(--text-muted)]">
                          {p.brandName} ·{" "}
                          {p.status === "PUBLISHED" ? (
                            <>
                              Published <DateTimeDisplay value={p.publishedAt} />
                            </>
                          ) : (
                            <>
                              Scheduled <DateTimeDisplay value={p.scheduledAt} />
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {p.postUrl ? (
                          <a
                            href={p.postUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--tcu-blue)] hover:bg-[var(--bg-subtle)]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Live URL
                          </a>
                        ) : null}
                        {canUpdate && p.status !== "PUBLISHED" && p.status !== "CANCELLED" ? (
                          <button
                            type="button"
                            onClick={() => openMarkPublished(p)}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Mark Published
                          </button>
                        ) : null}
                        <Link
                          href={`/production/publishing/${p.id}`}
                          className="rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                        >
                          Insights →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.id}
          emptyTitle="No placements found"
          emptyDescription="Schedule a post or adjust the status/platform filters."
        />
      )}

      {scheduleOpen ? (
        <ModalDialog
          open
          onClose={() => setScheduleOpen(false)}
          title="Schedule Platform Placement"
          description="Create a DRAFT or SCHEDULED placement. Posts only count as delivered once explicitly marked Published with a live URL."
        >
          <form onSubmit={handleScheduleSubmit} className="space-y-3.5">
            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Brand *</label>
                <select
                  required
                  value={brandId}
                  onChange={(e) => {
                    setBrandId(e.target.value);
                    setContentId("");
                  }}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Platform *</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {PLATFORMS.map((pl) => (
                    <option key={pl} value={pl}>
                      {pl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Content Deliverable *</label>
              <select
                required
                value={contentId}
                onChange={(e) => setContentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="">Select content item...</option>
                {availableContents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contentCode} · {c.title} ({c.workflowStatus})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Initial Status</label>
                <select
                  value={initialStatus}
                  onChange={(e) => setInitialStatus(e.target.value as "DRAFT" | "SCHEDULED")}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  <option value="SCHEDULED">SCHEDULED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Scheduled Date & Time {initialStatus === "SCHEDULED" ? "*" : ""}
                </label>
                <input
                  type="datetime-local"
                  required={initialStatus === "SCHEDULED"}
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !contentId}
                className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Save Placement"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {publishTarget ? (
        <ModalDialog
          open
          onClose={() => setPublishTarget(null)}
          title="Confirm Post Published"
          description="Verify live publication timestamp and post URL to count this deliverable as published."
        >
          <form onSubmit={handleMarkPublished} className="space-y-3.5">
            <div className="rounded-lg bg-[var(--bg-subtle)] p-3 text-xs">
              <div className="font-semibold text-[var(--text-primary)]">
                {publishTarget.contentTitle}
              </div>
              <div className="text-[var(--text-muted)]">
                {publishTarget.brandName} · {publishTarget.platform}
              </div>
            </div>

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-xs font-medium">Actual Published At *</label>
              <input
                type="datetime-local"
                required
                value={publishedLocal}
                onChange={(e) => setPublishedLocal(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Live Post URL *</label>
              <input
                type="url"
                required
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                placeholder="https://www.instagram.com/reel/..."
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishTarget(null)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !postUrl.trim()}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? "Updating..." : "Mark Published"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
