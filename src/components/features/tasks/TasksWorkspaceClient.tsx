"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Kanban,
  ListChecks,
  Plus,
  Users,
} from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";

const ModalDialog = nextDynamic(
  () => import("@/components/ui/ModalDialog").then((m) => m.ModalDialog),
  { ssr: false },
);
import type { MemberWorkloadRow } from "@/server/services/task-workload";
import {
  PRIORITIES,
  TASK_STATUSES,
  type BrandDoc,
  type ContentItemDoc,
  type MemberDoc,
  type Priority,
  type ProductionTaskDoc,
  type TaskStatus,
} from "@/types/domain";

type TaskTab = "my" | "all" | "board" | "overdue" | "unassigned" | "workload";

const TASK_TYPES = [
  "EDITING",
  "SHOOT_PREP",
  "SCRIPTING",
  "DESIGN",
  "REVIEW_FIX",
  "PUBLISHING",
  "CLIENT_FOLLOWUP",
  "GENERAL",
] as const;

export function TasksWorkspaceClient({
  currentUid,
  initialTasks,
  brands,
  members,
  contents,
  workload,
  canCreate,
  canUpdate,
  openNewByDefault = false,
}: {
  currentUid: string;
  initialTasks: ProductionTaskDoc[];
  brands: BrandDoc[];
  members: MemberDoc[];
  contents: ContentItemDoc[];
  workload: MemberWorkloadRow[];
  canCreate: boolean;
  canUpdate: boolean;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TaskTab>("my");
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TaskStatus>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | Priority>("ALL");

  const [createOpen, setCreateOpen] = useState(openNewByDefault && canCreate);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Blocker modal state
  const [blockingTask, setBlockingTask] = useState<ProductionTaskDoc | null>(null);
  const [blockerReason, setBlockerReason] = useState("");

  // Create form state
  const [title, setTitle] = useState("");
  const [taskType, setTaskType] = useState<string>("EDITING");
  const [brandId, setBrandId] = useState("");
  const [contentId, setContentId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [dueLocal, setDueLocal] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState("60");
  const [description, setDescription] = useState("");

  const nowMs = Date.now();

  function isOverdue(task: ProductionTaskDoc): boolean {
    return (
      task.status !== "COMPLETED" &&
      Boolean(task.dueAt) &&
      Date.parse(task.dueAt as string) < nowMs
    );
  }

  const stats = useMemo(() => {
    const open = initialTasks.filter((t) => t.status !== "COMPLETED").length;
    const overdue = initialTasks.filter((t) => isOverdue(t)).length;
    const blocked = initialTasks.filter((t) => t.status === "BLOCKED").length;
    const completed = initialTasks.filter((t) => t.status === "COMPLETED").length;
    return { open, overdue, blocked, completed };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialTasks.filter((t) => {
      if (tab === "my" && t.assigneeId !== currentUid) return false;
      if (tab === "overdue" && !isOverdue(t)) return false;
      if (tab === "unassigned" && Boolean(t.assigneeId)) return false;
      if (brandFilter && t.brandId !== brandFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.brandName ?? "").toLowerCase().includes(q) ||
        (t.contentTitle ?? "").toLowerCase().includes(q) ||
        (t.assigneeName ?? "").toLowerCase().includes(q) ||
        t.taskType.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTasks, tab, currentUid, search, brandFilter, statusFilter, priorityFilter]);

  const availableContents = useMemo(() => {
    if (!brandId) return contents;
    return contents.filter((c) => c.brandId === brandId);
  }, [contents, brandId]);

  async function handleStatusChange(taskId: string, status: TaskStatus, reason?: string) {
    setError(null);
    setActionBusyId(taskId);
    try {
      const res =
        status === "COMPLETED"
          ? await fetch(`/api/v1/tasks/${taskId}/complete`, { method: "POST" })
          : await fetch(`/api/v1/tasks/${taskId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status,
                ...(status === "BLOCKED" ? { blockerReason: reason } : {}),
              }),
            });

      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to update task.");
        return;
      }
      setBlockingTask(null);
      setBlockerReason("");
      router.refresh();
    } catch {
      setError("Network error while updating task.");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleAssign(taskId: string, nextAssigneeId: string) {
    setError(null);
    setActionBusyId(taskId);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assigneeId: nextAssigneeId ? nextAssigneeId : null,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to reassign task.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while reassigning task.");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const mins = Number(estimatedMinutes);
      const res = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          taskType: taskType.trim() || "GENERAL",
          ...(brandId ? { brandId } : {}),
          ...(contentId ? { contentId } : {}),
          ...(assigneeId ? { assigneeId } : {}),
          priority,
          ...(dueLocal ? { dueAt: new Date(dueLocal).toISOString() } : {}),
          ...(Number.isFinite(mins) && mins > 0 ? { estimatedMinutes: Math.round(mins) } : {}),
          description: description.trim(),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to create task.");
        return;
      }

      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setContentId("");
      router.refresh();
    } catch {
      setError("Network error creating task.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: ColumnDef<ProductionTaskDoc>[] = [
    {
      key: "title",
      header: "Task",
      render: (t) => (
        <div className="min-w-[200px]">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <span>{t.title}</span>
            {isOverdue(t) ? (
              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-700">
                Overdue
              </span>
            ) : null}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
              {t.taskType}
            </span>
            {t.contentTitle && t.contentId ? (
              <Link
                href={`/content/${t.contentId}`}
                className="text-[var(--tcu-blue)] hover:underline"
              >
                {t.contentTitle}
              </Link>
            ) : null}
          </div>
          {t.status === "BLOCKED" && t.blockerReason ? (
            <div className="mt-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] text-rose-800">
              Blocker: {t.blockerReason}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "brand",
      header: "Brand",
      render: (t) =>
        t.brandName && t.brandId ? (
          <Link
            href={`/brands/${t.brandId}`}
            className="text-xs font-medium text-[var(--tcu-blue)] hover:underline"
          >
            {t.brandName}
          </Link>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">Internal</span>
        ),
    },
    {
      key: "assignee",
      header: "Assignee",
      render: (t) =>
        canUpdate ? (
          <select
            aria-label={`Assign ${t.title}`}
            value={t.assigneeId ?? ""}
            disabled={actionBusyId === t.id}
            onChange={(e) => void handleAssign(t.id, e.target.value)}
            className="rounded-md border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs text-[var(--text-primary)]"
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-xs">{t.assigneeName ?? "Unassigned"}</span>
        ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (t) => <StatusBadge status={t.priority} />,
    },
    {
      key: "due",
      header: "Due",
      render: (t) => (
        <div className="text-xs">
          <DateTimeDisplay value={t.dueAt} />
          {t.estimatedMinutes ? (
            <div className="text-[11px] text-[var(--text-muted)]">{t.estimatedMinutes}m</div>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (t) =>
        canUpdate && t.status !== "COMPLETED" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {t.status === "NOT_STARTED" || t.status === "BLOCKED" || t.status === "REVISION" ? (
              <button
                type="button"
                disabled={actionBusyId === t.id}
                onClick={() => void handleStatusChange(t.id, "IN_PROGRESS")}
                className="rounded border border-[var(--border-strong)] bg-white px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-subtle)]"
              >
                Start
              </button>
            ) : null}
            {t.status === "IN_PROGRESS" ? (
              <button
                type="button"
                disabled={actionBusyId === t.id}
                onClick={() => void handleStatusChange(t.id, "REVIEW")}
                className="rounded border border-[var(--border-strong)] bg-white px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-subtle)]"
              >
                Review
              </button>
            ) : null}
            {t.status !== "BLOCKED" ? (
              <button
                type="button"
                disabled={actionBusyId === t.id}
                onClick={() => {
                  setBlockingTask(t);
                  setBlockerReason("");
                }}
                className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
              >
                Block
              </button>
            ) : null}
            <button
              type="button"
              disabled={actionBusyId === t.id}
              onClick={() => void handleStatusChange(t.id, "COMPLETED")}
              className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
            >
              Complete
            </button>
          </div>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">
            {t.completedAt ? <DateTimeDisplay value={t.completedAt} /> : "—"}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks & Team Workload"
        description="Track production tasks, blockers, overdue deliverables, and team capacity across TCU brands."
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-blue)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              New Task
            </button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Open Tasks"
          value={String(stats.open)}
          icon={<ListChecks className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Overdue"
          value={String(stats.overdue)}
          icon={<Clock className="h-4 w-4" />}
        />
        <KpiCard
          label="Blocked"
          value={String(stats.blocked)}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <KpiCard
          label="Completed"
          value={String(stats.completed)}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
        />
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: "my", label: "My Tasks", icon: ListChecks },
            { id: "all", label: "All Tasks", icon: ListChecks },
            { id: "board", label: "Board", icon: Kanban },
            { id: "overdue", label: `Overdue (${stats.overdue})`, icon: Clock },
            { id: "unassigned", label: "Unassigned", icon: AlertTriangle },
            { id: "workload", label: "Team Workload", icon: Users },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-[var(--tcu-navy)] text-white"
                  : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "workload" ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Open</th>
                <th className="px-4 py-3 text-right">Blocked</th>
                <th className="px-4 py-3 text-right">Overdue</th>
                <th className="px-4 py-3 text-right">Due Next 7d</th>
                <th className="px-4 py-3 text-right">Completed</th>
                <th className="px-4 py-3 text-right">Est. Open Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {workload.map((row) => (
                <tr key={row.uid} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                    {row.displayName}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]">
                    {row.role}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{row.openTasks}</td>
                  <td className="px-4 py-3 text-right text-amber-700">{row.blockedTasks}</td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-600">
                    {row.overdueTasks}
                  </td>
                  <td className="px-4 py-3 text-right">{row.dueNext7Days}</td>
                  <td className="px-4 py-3 text-right text-emerald-700">{row.completedTasks}</td>
                  <td className="px-4 py-3 text-right font-mono">
                    {(row.estimatedMinutesOpen / 60).toFixed(1)}h
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <FilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search tasks, brands, assignees, or linked content..."
          >
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brandCode} · {b.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | TaskStatus)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
            >
              <option value="ALL">All Statuses</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as "ALL" | Priority)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
            >
              <option value="ALL">All Priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </FilterBar>

          {tab === "board" ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {TASK_STATUSES.map((status) => {
                const items = filteredTasks.filter((t) => t.status === status);
                return (
                  <div
                    key={status}
                    className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <StatusBadge status={status} />
                      <span className="text-xs font-semibold text-[var(--text-muted)]">
                        {items.length}
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {items.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white p-3 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {t.title}
                            </span>
                            <StatusBadge status={t.priority} />
                          </div>
                          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                            {t.brandName ?? "Internal"} · {t.assigneeName ?? "Unassigned"}
                          </div>
                          {t.blockerReason ? (
                            <div className="mt-1.5 rounded bg-rose-50 px-2 py-1 text-[11px] text-rose-700">
                              {t.blockerReason}
                            </div>
                          ) : null}
                          {canUpdate && t.status !== "COMPLETED" ? (
                            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-2">
                              {t.status !== "IN_PROGRESS" ? (
                                <button
                                  type="button"
                                  disabled={actionBusyId === t.id}
                                  onClick={() => void handleStatusChange(t.id, "IN_PROGRESS")}
                                  className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] hover:bg-[var(--bg-subtle)]"
                                >
                                  Start
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={actionBusyId === t.id}
                                  onClick={() => void handleStatusChange(t.id, "REVIEW")}
                                  className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] hover:bg-[var(--bg-subtle)]"
                                >
                                  Review
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={actionBusyId === t.id}
                                onClick={() => void handleStatusChange(t.id, "COMPLETED")}
                                className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] text-white"
                              >
                                Done
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))}
                      {items.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
                          No tasks
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <DataTable
              rows={filteredTasks}
              columns={columns}
              rowKey={(r) => r.id}
              emptyTitle="No matching tasks"
              emptyDescription="Adjust your filters or create a new production task."
            />
          )}
        </>
      )}

      {blockingTask ? (
        <ModalDialog
          open
          onClose={() => {
            setBlockingTask(null);
            setBlockerReason("");
          }}
          title="Mark Task Blocked"
          description="Blocking a task requires an explicit blocker reason for the operations log."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleStatusChange(blockingTask.id, "BLOCKED", blockerReason);
            }}
            className="space-y-4"
          >
            <div className="text-xs font-medium text-[var(--text-primary)]">
              {blockingTask.title}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Blocker Reason *
              </label>
              <textarea
                required
                rows={3}
                value={blockerReason}
                onChange={(e) => setBlockerReason(e.target.value)}
                placeholder="e.g. Waiting for brand logo vector files from client..."
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockingTask(null)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === blockingTask.id || !blockerReason.trim()}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Blocked
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {createOpen ? (
        <ModalDialog
          open
          onClose={() => setCreateOpen(false)}
          title="New Production Task"
          description="Assign an actionable deliverable or operational task with due time and effort estimate."
        >
        <form onSubmit={handleCreateTask} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium">Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Edit Republic Day Reel v1"
              className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Task Type *</label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                {TASK_TYPES.map((tt) => (
                  <option key={tt} value={tt}>
                    {tt.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Brand</label>
              <select
                value={brandId}
                onChange={(e) => {
                  setBrandId(e.target.value);
                  setContentId("");
                }}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="">Internal / No Brand</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brandCode} · {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Linked Content Item</label>
              <select
                value={contentId}
                onChange={(e) => setContentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="">None</option>
                {availableContents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contentCode} · {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Assignee</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date & Time</label>
              <input
                type="datetime-local"
                value={dueLocal}
                onChange={(e) => setDueLocal(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Est. Minutes</label>
              <input
                type="number"
                min={5}
                max={10000}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cut hooks, add captions, export 9:16 1080p MP4."
              className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create Task"}
            </button>
          </div>
        </form>
      </ModalDialog>
      ) : null}
    </div>
  );
}
