"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArrowLeft, Check, Save } from "lucide-react";
import { PriorityBadge, StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { getAllowedNextStatuses } from "@/lib/workflow/content-transitions";
import {
  CONTENT_TYPES,
  PLATFORMS,
  PRIORITIES,
  type ContentItemDoc,
  type ContentType,
  type ContentWorkflowStatus,
  type MemberDoc,
  type Platform,
  type Priority,
  type PublicationDoc,
} from "@/types/domain";

export function ContentDetailClient({
  item,
  publications,
  members,
  canEdit,
  canArchive,
  canSetDeliveryException,
}: {
  item: ContentItemDoc;
  publications: PublicationDoc[];
  members: MemberDoc[];
  canEdit: boolean;
  canArchive: boolean;
  canSetDeliveryException: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(item.title);
  const [contentType, setContentType] = useState<ContentType>(item.contentType);
  const [platforms, setPlatforms] = useState<Platform[]>(item.platforms);
  const [priority, setPriority] = useState<Priority>(item.priority);
  const [ownerId, setOwnerId] = useState(item.ownerId ?? "");
  const [plannedDate, setPlannedDate] = useState(item.plannedDate ?? "");
  const [targetPublishDate, setTargetPublishDate] = useState(item.targetPublishDate ?? "");
  const [campaignName, setCampaignName] = useState(item.campaignName ?? "");
  const [brief, setBrief] = useState(item.brief);
  const [caption, setCaption] = useState(item.caption ?? "");
  const [cta, setCta] = useState(item.cta ?? "");
  const [exceptionReason, setExceptionReason] = useState(
    item.manualDeliveryException?.reason ?? "",
  );

  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextStatuses = getAllowedNextStatuses(item.workflowStatus);

  function togglePlatform(p: Platform) {
    setPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p],
    );
  }

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          contentType,
          platforms,
          priority,
          ownerId: ownerId || null,
          plannedDate: plannedDate || null,
          targetPublishDate: targetPublishDate || null,
          campaignName: campaignName.trim() || null,
          brief,
          caption,
          cta,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to update content item.");
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update content item.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(nextStatus: ContentWorkflowStatus) {
    setError(null);
    let cancellationReason: string | undefined;
    if (nextStatus === "CANCELLED") {
      const input = window.prompt("Enter cancellation reason (required):");
      if (!input?.trim()) return;
      cancellationReason = input.trim();
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowStatus: nextStatus, cancellationReason }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Status transition failed.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status transition failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDeliveryException(delivered: boolean) {
    setError(null);
    if (delivered && !exceptionReason.trim()) {
      setError("A written reason is required to mark a manual delivery exception.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manualDeliveryException: delivered
            ? { delivered: true, reason: exceptionReason.trim() }
            : null,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to update delivery exception.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update delivery exception.");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive() {
    if (!window.confirm(`Archive ${item.contentCode}?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/content/${item.id}/archive`, { method: "POST" });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Archive failed.");
      }
      router.push("/content");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-4">
        <Link
          href="/content"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Content Workspace
        </Link>
        <Link
          href={`/brands/${item.brandId}`}
          className="text-xs font-medium text-[var(--text-secondary)] hover:underline"
        >
          Brand: {item.brandId} ({item.brandName})
        </Link>
      </div>

      <PageHeader
        eyebrow={`${item.brandId} · ${item.contentCode}`}
        title={item.title}
        description={`${item.contentType.replaceAll("_", " ")} · ${item.platforms.join(", ")}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge priority={item.priority} />
            <StatusBadge status={item.workflowStatus} />
            {canArchive ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleArchive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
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

      {saved ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <Check className="h-4 w-4" />
          Content item updated and logged to auditEvents.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Form */}
        <form onSubmit={handleSaveDetails} className="space-y-5 lg:col-span-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Brief & Creative Details
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Title
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                    Format
                  </label>
                  <select
                    disabled={!canEdit}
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
                    disabled={!canEdit}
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
                    disabled={!canEdit}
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
                        disabled={!canEdit}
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

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                    Planned Date
                  </label>
                  <input
                    type="date"
                    disabled={!canEdit}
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
                    disabled={!canEdit}
                    value={targetPublishDate}
                    onChange={(e) => setTargetPublishDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                    Campaign
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Creative Brief
                </label>
                <textarea
                  rows={4}
                  disabled={!canEdit}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                    Caption Draft
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                    Call to Action (CTA)
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={cta}
                    onChange={(e) => setCta(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {canEdit ? (
              <div className="mt-5 flex justify-end border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                  {busy ? "Saving..." : "Save Changes"}
                </button>
              </div>
            ) : null}
          </div>
        </form>

        {/* Right Sidebar: Transitions & Delivery Exception */}
        <div className="space-y-5">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Workflow Status</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Current stage: <span className="font-semibold">{item.workflowStatus}</span>
            </p>
            {item.cancellationReason ? (
              <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                Cancelled: {item.cancellationReason}
              </p>
            ) : null}

            {canEdit && nextStatuses.length > 0 ? (
              <div className="mt-4 flex flex-col gap-2">
                {nextStatuses.map((ns) => (
                  <button
                    key={ns}
                    type="button"
                    disabled={busy}
                    onClick={() => handleTransition(ns)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      ns === "CANCELLED"
                        ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                        : "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    Move to {ns.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Deliverable Counting
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Linked publications: {publications.length}. Items not meant for public posting can be
              marked delivered with an auditable reason.
            </p>

            {item.manualDeliveryException?.delivered ? (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <div className="font-semibold">Marked Delivered (Manual Exception)</div>
                <div className="mt-1">{item.manualDeliveryException.reason}</div>
              </div>
            ) : null}

            {canSetDeliveryException ? (
              <div className="mt-3 space-y-2.5">
                <input
                  type="text"
                  value={exceptionReason}
                  onChange={(e) => setExceptionReason(e.target.value)}
                  placeholder="Reason (e.g., Story pack delivered on WhatsApp)"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleDeliveryException(true)}
                    className="flex-1 rounded-lg bg-[var(--tcu-navy)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark Delivered
                  </button>
                  {item.manualDeliveryException?.delivered ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleDeliveryException(false)}
                      className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
