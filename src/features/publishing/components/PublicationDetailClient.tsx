"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, CheckCircle2, ExternalLink, Plus } from "lucide-react";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  METRIC_SOURCES,
  type MetricSource,
  type PublicationDoc,
  type PublicationMetricDoc,
} from "@/types/domain";

export function PublicationDetailClient({
  publication,
  metrics,
  canUpdate,
}: {
  publication: PublicationDoc;
  metrics: PublicationMetricDoc[];
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [publishedLocal, setPublishedLocal] = useState(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  );
  const [postUrl, setPostUrl] = useState(publication.postUrl ?? "");

  // Snapshot metrics form
  const [capturedLocal, setCapturedLocal] = useState(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  );
  const [reach, setReach] = useState("");
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [comments, setComments] = useState("");
  const [shares, setShares] = useState("");
  const [saves, setSaves] = useState("");
  const [storyFrames, setStoryFrames] = useState("");
  const [source, setSource] = useState<MetricSource>("MANUAL");
  const [notes, setNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleMarkPublished(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/production/publications/${publication.id}/mark-published`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishedAt: new Date(publishedLocal).toISOString(),
          postUrl: postUrl.trim(),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to mark publication published.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error updating publication.");
    } finally {
      setBusy(false);
    }
  }

  function optionalInt(raw: string): number | undefined {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const val = Number(trimmed);
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : undefined;
  }

  async function handleRecordMetrics(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = {
        capturedAt: new Date(capturedLocal).toISOString(),
        reach: optionalInt(reach),
        views: optionalInt(views),
        likes: optionalInt(likes),
        comments: optionalInt(comments),
        shares: optionalInt(shares),
        saves: optionalInt(saves),
        storyFrames: optionalInt(storyFrames),
        source,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };

      const res = await fetch(`/api/v1/production/publications/${publication.id}/metrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to record metrics snapshot.");
        return;
      }

      setNotes("");
      router.refresh();
    } catch {
      setError("Network error recording metrics.");
    } finally {
      setBusy(false);
    }
  }

  const latest = publication.latestMetrics;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/production/publishing"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--tcu-blue)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Publishing
        </Link>
      </div>

      <PageHeader
        title={`${publication.platform} · ${publication.contentTitle}`}
        description={publication.brandName}
        actions={<StatusBadge status={publication.status} />}
      />

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {canUpdate && publication.status !== "PUBLISHED" && publication.status !== "CANCELLED" ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Mark Post Published
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Scheduled timestamps never auto-publish. Enter the verified publish time and live
                post URL.
              </p>
              <form onSubmit={handleMarkPublished} className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Published At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={publishedLocal}
                    onChange={(e) => setPublishedLocal(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Post URL *</label>
                  <input
                    type="url"
                    required
                    value={postUrl}
                    onChange={(e) => setPostUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {busy ? "Confirming..." : "Confirm Published"}
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {publication.status === "PUBLISHED" && canUpdate ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Plus className="h-4 w-4 text-[var(--tcu-blue)]" />
                Record Performance Snapshot
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Appends an immutable point-in-time snapshot to{" "}
                <code className="font-mono">publicationMetrics</code> without overwriting prior
                history.
              </p>

              <form onSubmit={handleRecordMetrics} className="mt-4 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Captured At *</label>
                    <input
                      type="datetime-local"
                      required
                      value={capturedLocal}
                      onChange={(e) => setCapturedLocal(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Source</label>
                    <select
                      value={source}
                      onChange={(e) => setSource(e.target.value as MetricSource)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                    >
                      {METRIC_SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Reach</label>
                    <input
                      type="number"
                      min={0}
                      value={reach}
                      onChange={(e) => setReach(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Views</label>
                    <input
                      type="number"
                      min={0}
                      value={views}
                      onChange={(e) => setViews(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Likes</label>
                    <input
                      type="number"
                      min={0}
                      value={likes}
                      onChange={(e) => setLikes(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Comments</label>
                    <input
                      type="number"
                      min={0}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Shares</label>
                    <input
                      type="number"
                      min={0}
                      value={shares}
                      onChange={(e) => setShares(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Saves</label>
                    <input
                      type="number"
                      min={0}
                      value={saves}
                      onChange={(e) => setSaves(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Story Frames</label>
                    <input
                      type="number"
                      min={0}
                      value={storyFrames}
                      onChange={(e) => setStoryFrames(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Notes</label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="48h check-in"
                      className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {busy ? "Saving..." : "Append Snapshot"}
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <BarChart3 className="h-4 w-4 text-[var(--tcu-blue)]" />
              Metric Snapshot History ({metrics.length})
            </h2>

            {metrics.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
                No metric snapshots recorded yet.
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[10.5px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2">Captured</th>
                      <th className="px-3 py-2 text-right">Reach</th>
                      <th className="px-3 py-2 text-right">Views</th>
                      <th className="px-3 py-2 text-right">Likes</th>
                      <th className="px-3 py-2 text-right">Comments</th>
                      <th className="px-3 py-2 text-right">Shares</th>
                      <th className="px-3 py-2 text-right">Saves</th>
                      <th className="px-3 py-2">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {metrics.map((m) => (
                      <tr key={m.id}>
                        <td className="px-3 py-2">
                          <DateTimeDisplay value={m.capturedAt} />
                          {m.notes ? (
                            <div className="text-[11px] text-[var(--text-muted)]">{m.notes}</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {m.reach?.toLocaleString("en-IN") ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {m.views?.toLocaleString("en-IN") ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {m.likes?.toLocaleString("en-IN") ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {m.comments?.toLocaleString("en-IN") ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {m.shares?.toLocaleString("en-IN") ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {m.saves?.toLocaleString("en-IN") ?? "—"}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">{m.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Placement Details
            </h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Brand</dt>
                <dd>
                  <Link
                    href={`/brands/${publication.brandId}`}
                    className="font-medium text-[var(--tcu-blue)] hover:underline"
                  >
                    {publication.brandName}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Content Item</dt>
                <dd>
                  <Link
                    href={`/content/${publication.contentId}`}
                    className="font-medium text-[var(--tcu-blue)] hover:underline"
                  >
                    Open Content →
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Scheduled At</dt>
                <dd>
                  <DateTimeDisplay value={publication.scheduledAt} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Published At</dt>
                <dd>
                  <DateTimeDisplay value={publication.publishedAt} />
                </dd>
              </div>
              {publication.postUrl ? (
                <div className="pt-1">
                  <a
                    href={publication.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--tcu-blue)] hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Live Post
                  </a>
                </div>
              ) : null}
            </dl>
          </div>

          {latest ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Latest Engagement Summary
              </h3>
              <div className="mt-3 text-2xl font-bold text-[var(--tcu-navy)] tabular-nums">
                {latest.engagementRate != null ? `${latest.engagementRate}%` : "N/A"}
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                TCU Engagement Rate = (Likes + Comments + Shares + Saves) / Reach × 100
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
