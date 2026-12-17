"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Columns3, List, Plus, User } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { BrandAvatar } from "@/components/domain/KpiCard";
import { PriorityBadge, StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { getAllowedNextStatuses } from "@/lib/workflow/content-transitions";
import {
  CONTENT_TYPES,
  CONTENT_WORKFLOW_STATUSES,
  PLATFORMS,
  PRIORITIES,
  type BrandDoc,
  type ContentItemDoc,
  type ContentType,
  type ContentWorkflowStatus,
  type MemberDoc,
  type Platform,
  type Priority,
} from "@/types/domain";

type ViewMode = "table" | "board" | "calendar";

const BOARD_COLUMNS: readonly ContentWorkflowStatus[] = [
  "BACKLOG",
  "PLANNED",
  "IN_PRODUCTION",
  "IN_REVIEW",
  "APPROVED",
  "READY_TO_PUBLISH",
  "PUBLISHED",
];

export function ContentWorkspaceClient({
  initialItems,
  brands,
  members,
  currentUid,
  canCreate,
  defaultBrandId = "",
  openNewByDefault = false,
}: {
  initialItems: ContentItemDoc[];
  brands: BrandDoc[];
  members: MemberDoc[];
  currentUid: string;
  canCreate: boolean;
  defaultBrandId?: string;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<ViewMode>("table");
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState(defaultBrandId);
  const [typeFilter, setTypeFilter] = useState<"ALL" | ContentType>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ContentWorkflowStatus>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | Priority>("ALL");

  const [modalOpen, setModalOpen] = useState(openNewByDefault && canCreate);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create content form
  const [brandId, setBrandId] = useState(defaultBrandId || brands[0]?.id || "");
  const [contentCode, setContentCode] = useState("");
  const [title, setTitle] = useState("");
  const [contentType, setContentType] = useState<ContentType>("REEL");
  const [platforms, setPlatforms] = useState<Platform[]>(["INSTAGRAM"]);
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [ownerId, setOwnerId] = useState(currentUid);
  const [plannedDate, setPlannedDate] = useState("");
  const [targetPublishDate, setTargetPublishDate] = useState("");
  const [brief, setBrief] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialItems.filter((item) => {
      if (onlyMine && item.ownerId !== currentUid) return false;
      if (brandFilter && item.brandId !== brandFilter) return false;
      if (typeFilter !== "ALL" && item.contentType !== typeFilter) return false;
      if (statusFilter !== "ALL" && item.workflowStatus !== statusFilter) return false;
      if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.contentCode.toLowerCase().includes(q) ||
        item.brandName.toLowerCase().includes(q)
      );
    });
  }, [
    initialItems,
    onlyMine,
    currentUid,
    brandFilter,
    typeFilter,
    statusFilter,
    priorityFilter,
    search,
  ]);

  const calendarGroups = useMemo(() => {
    const groups = new Map<string, ContentItemDoc[]>();
    for (const item of filteredItems) {
      const key = item.targetPublishDate || item.plannedDate || "Unscheduled";
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredItems]);

  function togglePlatform(p: Platform) {
    setPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p],
    );
  }

  async function handleCreateContent(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const code =
        contentCode.trim().toUpperCase() ||
        `${brandId || "TCU"}-${String(initialItems.length + 1).padStart(3, "0")}`;

      const res = await fetch("/api/v1/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          contentCode: code,
          title: title.trim(),
          contentType,
          platforms,
          priority,
          workflowStatus: plannedDate ? "PLANNED" : "BACKLOG",
          ownerId: ownerId || undefined,
          plannedDate: plannedDate || undefined,
          targetPublishDate: targetPublishDate || undefined,
          brief: brief.trim(),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to create content item.");
      }
      setContentCode("");
      setTitle("");
      setBrief("");
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create content item.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickTransition(item: ContentItemDoc, nextStatus: ContentWorkflowStatus) {
    setError(null);
    let cancellationReason: string | undefined;
    if (nextStatus === "CANCELLED") {
      const input = window.prompt("Provide a cancellation reason:");
      if (!input?.trim()) return;
      cancellationReason = input.trim();
    }
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/v1/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowStatus: nextStatus, cancellationReason }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Transition failed.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transition failed.");
    } finally {
      setBusyId(null);
    }
  }

  const columns: ColumnDef<ContentItemDoc>[] = [
    {
      key: "title",
      header: "Content",
      render: (c) => (
        <Link href={`/content/${c.id}`} className="group block">
          <div className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--tcu-blue)] group-hover:underline">
            {c.title}
          </div>
          <div className="font-mono text-[11px] text-[var(--text-muted)]">{c.contentCode}</div>
        </Link>
      ),
    },
    {
      key: "brandName",
      header: "Brand",
      render: (c) => (
        <Link href={`/brands/${c.brandId}`} className="flex items-center gap-2 hover:underline">
          <BrandAvatar code={c.brandId} size="sm" />
          <span className="text-xs font-medium text-[var(--text-primary)]">{c.brandName}</span>
        </Link>
      ),
    },
    {
      key: "contentType",
      header: "Format & Platforms",
      render: (c) => (
        <div>
          <div className="text-xs font-semibold">{c.contentType.replaceAll("_", " ")}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{c.platforms.join(", ")}</div>
        </div>
      ),
    },
    {
      key: "ownerName",
      header: "Owner",
      render: (c) => (
        <span className="text-xs text-[var(--text-secondary)]">{c.ownerName ?? "Unassigned"}</span>
      ),
    },
    {
      key: "targetPublishDate",
      header: "Publish Date",
      render: (c) => (
        <span className="text-xs tabular-nums">{c.targetPublishDate ?? c.plannedDate ?? "—"}</span>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (c) => <PriorityBadge priority={c.priority} />,
    },
    {
      key: "workflowStatus",
      header: "Status",
      render: (c) => <StatusBadge status={c.workflowStatus} />,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Content Operations"
        title="Content Workspace"
        description="Plan briefs, track production status, and coordinate deliverables across all client brands."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-white p-0.5">
              {(
                [
                  { id: "table", label: "Table", icon: List },
                  { id: "board", label: "Board", icon: Columns3 },
                  { id: "calendar", label: "Calendar", icon: Calendar },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setView(v.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      view === v.id
                        ? "bg-[var(--tcu-navy)] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {v.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setOnlyMine((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                onlyMine
                  ? "border-[var(--tcu-blue)] bg-blue-50 text-[var(--tcu-blue)]"
                  : "border-[var(--border-strong)] bg-white text-[var(--text-secondary)]"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              My Content
            </button>

            {canCreate ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                New Content
              </button>
            ) : null}
          </div>
        }
      />

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          {error}
        </div>
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by title, code, or brand..."
        resultCount={`Showing ${filteredItems.length} of ${initialItems.length} items`}
        hasActiveFilters={
          Boolean(search) ||
          Boolean(brandFilter) ||
          typeFilter !== "ALL" ||
          statusFilter !== "ALL" ||
          priorityFilter !== "ALL" ||
          onlyMine
        }
        onClear={() => {
          setSearch("");
          setBrandFilter("");
          setTypeFilter("ALL");
          setStatusFilter("ALL");
          setPriorityFilter("ALL");
          setOnlyMine(false);
        }}
      >
        <select
          aria-label="Filter by brand"
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.brandCode} · {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by format"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "ALL" | ContentType)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Formats</option>
          {CONTENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replaceAll("_", " ")}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | ContentWorkflowStatus)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Statuses</option>
          {CONTENT_WORKFLOW_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll("_", " ")}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as "ALL" | Priority)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </FilterBar>

      {view === "table" ? (
        <DataTable
          rows={filteredItems}
          columns={columns}
          rowKey={(c) => c.id}
          emptyTitle="No content items found"
          emptyDescription="Create a content item or adjust your active filters."
        />
      ) : null}

      {view === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {BOARD_COLUMNS.map((colStatus) => {
            const colItems = filteredItems.filter((i) => i.workflowStatus === colStatus);
            return (
              <div
                key={colStatus}
                className="w-72 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <StatusBadge status={colStatus} />
                  <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                    {colItems.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-3 py-6 text-center text-[11px] text-[var(--text-muted)]">
                      Empty
                    </div>
                  ) : (
                    colItems.map((item) => {
                      const nextStatuses = getAllowedNextStatuses(item.workflowStatus).filter(
                        (s) => s !== "CANCELLED",
                      );
                      return (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white p-3 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10.5px] font-bold text-[var(--tcu-blue)]">
                              {item.brandId} · {item.contentCode}
                            </span>
                            <PriorityBadge priority={item.priority} />
                          </div>
                          <Link
                            href={`/content/${item.id}`}
                            className="mt-1.5 block text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--tcu-blue)] hover:underline"
                          >
                            {item.title}
                          </Link>
                          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                            {item.contentType.replaceAll("_", " ")} ·{" "}
                            {item.targetPublishDate ?? item.plannedDate ?? "No date"}
                          </div>
                          {nextStatuses.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1 border-t border-[var(--border-subtle)] pt-2">
                              {nextStatuses.slice(0, 2).map((ns) => (
                                <button
                                  key={ns}
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handleQuickTransition(item, ns)}
                                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                                >
                                  → {ns.replaceAll("_", " ")}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {view === "calendar" ? (
        <div className="space-y-4">
          {calendarGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center text-sm text-[var(--text-secondary)]">
              No scheduled or planned content items match the current filters.
            </div>
          ) : (
            calendarGroups.map(([dateKey, items]) => (
              <div
                key={dateKey}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                  <span className="font-mono text-xs font-bold text-[var(--tcu-navy)]">
                    {dateKey}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{items.length} items</span>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <BrandAvatar code={item.brandId} size="sm" />
                        <div>
                          <Link
                            href={`/content/${item.id}`}
                            className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--tcu-blue)] hover:underline"
                          >
                            {item.title}
                          </Link>
                          <div className="text-xs text-[var(--text-muted)]">
                            {item.contentCode} · {item.contentType} · {item.platforms.join(", ")}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={item.priority} />
                        <StatusBadge status={item.workflowStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* New Content Item Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Content Item"
        description="Link a creative asset to one brand, select target platforms, and capture the brief."
      >
        <form onSubmit={handleCreateContent} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Brand
              </label>
              <select
                required
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brandCode} · {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Content Code
              </label>
              <input
                type="text"
                value={contentCode}
                onChange={(e) => setContentCode(e.target.value.toUpperCase())}
                placeholder={`${brandId || "BR01"}-001`}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Festive Collection Teaser Reel"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Format
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                {CONTENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Owner
              </label>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Platforms
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const active = platforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePlatform(p)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active
                        ? "border-[var(--tcu-navy)] bg-[var(--tcu-navy)] text-white"
                        : "border-[var(--border-strong)] bg-white text-[var(--text-secondary)]"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Planned Date
              </label>
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Target Publish Date
              </label>
              <input
                type="date"
                value={targetPublishDate}
                onChange={(e) => setTargetPublishDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Creative Brief
            </label>
            <textarea
              rows={3}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Hook, visual direction, key shots, and deliverable notes..."
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create Content"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
