"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Play,
  RefreshCw,
} from "lucide-react";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { cn } from "@/lib/utils/cn";
import type { JobRunDoc, NotificationDoc, NotificationType } from "@/types/domain";

const TYPE_META: Record<
  NotificationType,
  { label: string; badgeClass: string }
> = {
  TASK_ASSIGNED: {
    label: "Task Assigned",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  APPROVAL_REQUESTED: {
    label: "Approval Needed",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  APPROVAL_DECISION: {
    label: "Approval Update",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  SHOOT_ASSIGNED: {
    label: "Shoot Alert",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  FOLLOWUP_DUE: {
    label: "Follow-up Due",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
  },
  INVOICE_OVERDUE: {
    label: "Invoice Overdue",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  DAILY_DIGEST: {
    label: "Daily Digest",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-200",
  },
  SYSTEM: {
    label: "System",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

function dispatchNotificationsSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("tcu:notifications-updated"));
  }
}

export function NotificationsClient({
  initialItems,
  initialUnreadCount,
  initialJobRuns,
  canRunDigest,
}: {
  initialItems: NotificationDoc[];
  initialUnreadCount: number;
  initialJobRuns: JobRunDoc[];
  canRunDigest: boolean;
}) {
  const [items, setItems] = useState<NotificationDoc[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [jobRuns, setJobRuns] = useState<JobRunDoc[]>(initialJobRuns);
  const [filterMode, setFilterMode] = useState<"all" | "unread">("all");
  const [typeFilter, setTypeFilter] = useState<"ALL" | NotificationType>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [runningDigest, setRunningDigest] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (filterMode === "unread" && item.readAt) return false;
      if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
      return true;
    });
  }, [items, filterMode, typeFilter]);

  const overdueOrUrgentCount = useMemo(
    () =>
      items.filter(
        (i) =>
          !i.readAt &&
          (i.type === "INVOICE_OVERDUE" || i.type === "FOLLOWUP_DUE" || i.type === "DAILY_DIGEST"),
      ).length,
    [items],
  );

  const lastRun = jobRuns[0] ?? null;

  async function refreshAll() {
    setRefreshing(true);
    try {
      const [notifRes, jobsRes] = await Promise.all([
        fetch("/api/v1/account/notifications?limit=60"),
        canRunDigest ? fetch("/api/v1/jobs/daily-digest") : Promise.resolve(null),
      ]);
      if (notifRes.ok) {
        const json = (await notifRes.json()) as {
          data?: { items: NotificationDoc[]; unreadCount: number };
        };
        if (json.data) {
          setItems(json.data.items);
          setUnreadCount(json.data.unreadCount);
        }
      }
      if (jobsRes && jobsRes.ok) {
        const jobsJson = (await jobsRes.json()) as { data?: { runs: JobRunDoc[] } };
        if (jobsJson.data) {
          setJobRuns(jobsJson.data.runs);
        }
      }
      dispatchNotificationsSync();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleMarkRead(notificationId: string) {
    setBusyId(notificationId);
    setBanner(null);
    try {
      const res = await fetch(`/api/v1/account/notifications/${notificationId}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (!res.ok) {
        setBanner({ kind: "err", text: "Unable to mark notification as read." });
        return;
      }
      const json = (await res.json()) as { data?: NotificationDoc };
      if (json.data) {
        setItems((prev) =>
          prev.map((item) => (item.id === notificationId ? json.data! : item)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        dispatchNotificationsSync();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    setBanner(null);
    try {
      const res = await fetch("/api/v1/account/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read" }),
      });
      if (!res.ok) {
        setBanner({ kind: "err", text: "Unable to mark notifications as read." });
        return;
      }
      const json = (await res.json()) as { data?: { markedReadCount: number; readAt: string } };
      const readAt = json.data?.readAt ?? new Date().toISOString();
      setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
      setUnreadCount(0);
      setBanner({
        kind: "ok",
        text: `Marked ${json.data?.markedReadCount ?? 0} notification(s) as read.`,
      });
      dispatchNotificationsSync();
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleRunDigest(force = false) {
    setRunningDigest(true);
    setBanner(null);
    try {
      const res = await fetch("/api/v1/jobs/daily-digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force }),
      });
      const json = (await res.json()) as {
        data?: { skipped: boolean; reason?: string; jobRun: JobRunDoc };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setBanner({
          kind: "err",
          text: json.error?.message ?? "Failed to trigger daily digest job.",
        });
        return;
      }

      if (json.data.skipped) {
        setBanner({
          kind: "ok",
          text: `Daily digest for ${json.data.jobRun.dateKey} already ran today (idempotent skip).`,
        });
      } else {
        const s = json.data.jobRun.summary;
        setBanner({
          kind: "ok",
          text: `Daily digest completed for ${json.data.jobRun.dateKey}: ${s.notificationsCreated} notification(s), ${s.invoicesTransitionedOverdue} invoice(s) marked OVERDUE.`,
        });
      }
      await refreshAll();
    } finally {
      setRunningDigest(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Digest"
        description="Real-time workflow alerts, shoot & approval updates, and daily IST operational digests."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canRunDigest && (
              <button
                type="button"
                onClick={() => handleRunDigest(false)}
                disabled={runningDigest}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold text-[var(--tcu-navy)] shadow-2xs transition hover:bg-[var(--bg-subtle)] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 text-[var(--tcu-navy)]" />
                {runningDigest ? "Running Digest..." : "Run Daily Digest"}
              </button>
            )}
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingAll || unreadCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-2xs transition hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {markingAll ? "Marking..." : "Mark All Read"}
            </button>
            <button
              type="button"
              onClick={refreshAll}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3 py-2 text-xs font-semibold text-white shadow-2xs transition hover:opacity-95 disabled:opacity-50"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              Refresh
            </button>
          </div>
        }
      />

      {banner && (
        <div
          className={cn(
            "rounded-xl border px-4 py-3 text-sm font-medium",
            banner.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900",
          )}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Unread Alerts"
          value={String(unreadCount)}
          hint={`${items.length} total loaded`}
          accent={unreadCount > 0 ? "blue" : "default"}
        />
        <KpiCard
          label="Priority & Digest Unread"
          value={String(overdueOrUrgentCount)}
          hint="Follow-ups, overdue invoices, digest"
          accent={overdueOrUrgentCount > 0 ? "blue" : "default"}
        />
        <KpiCard
          label="Last Digest Date"
          value={lastRun ? lastRun.dateKey : "Not Run"}
          hint={lastRun ? `Status: ${lastRun.status}` : "Asia/Kolkata daily sweep"}
        />
        <KpiCard
          label="Digest Alerts Sent"
          value={lastRun ? String(lastRun.summary.notificationsCreated) : "0"}
          hint={
            lastRun
              ? `${lastRun.summary.invoicesTransitionedOverdue} invoice(s) marked overdue`
              : "Run daily digest to sweep overdue items"
          }
          accent="green"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-white p-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              filterMode === "all"
                ? "bg-[var(--tcu-navy)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
            )}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("unread")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              filterMode === "unread"
                ? "bg-[var(--tcu-navy)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
            )}
          >
            Unread ({unreadCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="notif-type-filter" className="text-xs font-medium text-[var(--text-muted)]">
            Category
          </label>
          <select
            id="notif-type-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "ALL" | NotificationType)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="ALL">All Categories</option>
            {Object.entries(TYPE_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Notification List */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
        {visibleItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <Bell className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {filterMode === "unread" ? "You're all caught up!" : "No notifications yet"}
            </p>
            <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
              Alerts appear automatically when tasks, shoot crews, or approvals are assigned to you, or when the daily IST ops digest runs.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {visibleItems.map((item) => {
              const meta = TYPE_META[item.type] ?? TYPE_META.SYSTEM;
              const isUnread = !item.readAt;
              return (
                <li
                  key={item.id}
                  className={cn(
                    "flex flex-col gap-3 px-4 py-4 transition sm:flex-row sm:items-center sm:justify-between",
                    isUnread ? "bg-indigo-50/35" : "bg-white",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isUnread && (
                        <span
                          className="inline-block h-2 w-2 rounded-full bg-rose-600"
                          aria-label="Unread"
                        />
                      )}
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                          meta.badgeClass,
                        )}
                      >
                        {meta.label}
                      </span>
                      {item.brandName && (
                        <span className="text-xs font-semibold text-[var(--tcu-navy)]">
                          {item.brandName}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" />
                        <DateTimeDisplay value={item.createdAt} />
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.message}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.linkHref && (
                      <Link
                        href={item.linkHref}
                        onClick={() => {
                          if (isUnread) void handleMarkRead(item.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--tcu-navy)] hover:bg-[var(--bg-subtle)]"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(item.id)}
                        disabled={busyId === item.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-slate-200/70 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {busyId === item.id ? "Saving..." : "Mark Read"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Scheduled Digest Job History (Admins / Ops Managers only) */}
      {canRunDigest && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[var(--tcu-navy)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent Daily Digest Runs (IST Idempotency Log)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleRunDigest(true)}
              disabled={runningDigest}
              className="text-xs font-semibold text-[var(--tcu-navy)] underline-offset-2 hover:underline disabled:opacity-50"
            >
              Re-run today (idempotent alerts)
            </button>
          </div>
          {jobRuns.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No scheduled digest runs recorded yet. Configure your daily cron to POST{" "}
              <code>/api/v1/jobs/daily-digest</code> with <code>CRON_SECRET</code> or click Run Daily Digest above.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 pr-4 font-semibold">IST Date</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 pr-4 font-semibold">Overdue Tasks</th>
                    <th className="py-2 pr-4 font-semibold">Follow-ups</th>
                    <th className="py-2 pr-4 font-semibold">Shoots 24h</th>
                    <th className="py-2 pr-4 font-semibold">Overdue Invoices</th>
                    <th className="py-2 pr-4 font-semibold">Alerts Created</th>
                    <th className="py-2 font-semibold">Ran At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {jobRuns.map((run) => (
                    <tr key={run.id}>
                      <td className="py-2 pr-4 font-mono font-semibold text-[var(--text-primary)]">
                        {run.dateKey}
                      </td>
                      <td className="py-2 pr-4">
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                            run.status === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-700"
                              : run.status === "FAILED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-700",
                          )}
                        >
                          {run.status}
                        </span>
                      </td>
                      <td className="py-2 pr-4">{run.summary.overdueTasksCount}</td>
                      <td className="py-2 pr-4">{run.summary.dueFollowupsCount}</td>
                      <td className="py-2 pr-4">{run.summary.upcomingShootsCount}</td>
                      <td className="py-2 pr-4">
                        {run.summary.overdueInvoicesDetected} ({run.summary.invoicesTransitionedOverdue} transitioned)
                      </td>
                      <td className="py-2 pr-4 font-semibold">{run.summary.notificationsCreated}</td>
                      <td className="py-2 text-[var(--text-muted)]">
                        <DateTimeDisplay value={run.completedAt ?? run.startedAt} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
