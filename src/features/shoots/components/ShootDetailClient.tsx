"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Check, ExternalLink, Save } from "lucide-react";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  SHOOT_STATUSES,
  type ContentItemDoc,
  type ShootDoc,
  type ShootStatus,
} from "@/types/domain";
import type { CrewConflict } from "@/features/shoots/services/shoot-conflicts";

export function ShootDetailClient({
  shoot,
  linkedContent,
  canEdit,
}: {
  shoot: ShootDoc;
  linkedContent: ContentItemDoc[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<ShootStatus>(shoot.status);
  const [location, setLocation] = useState(shoot.location);
  const [shotListText, setShotListText] = useState(shoot.shotList.join("\n"));
  const [propsText, setPropsText] = useState(shoot.props.join(", "));
  const [rawUrl, setRawUrl] = useState(shoot.rawFootage?.driveUrl ?? "");
  const [rawNotes, setRawNotes] = useState(shoot.rawFootage?.notes ?? "");
  const [notes, setNotes] = useState(shoot.notes ?? "");

  const [conflicts, setConflicts] = useState<CrewConflict[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/production/shoots/${shoot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          location: location.trim(),
          shotList: shotListText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          props: propsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          ...(rawUrl || rawNotes
            ? {
                rawFootage: {
                  driveUrl: rawUrl.trim() || undefined,
                  notes: rawNotes.trim() || undefined,
                },
              }
            : {}),
          notes: notes.trim(),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to update shoot.");
      }

      const { data } = (await res.json()) as {
        data: { shoot: ShootDoc; conflicts: CrewConflict[] };
      };
      setConflicts(data.conflicts ?? []);
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update shoot.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3">
        <Link
          href="/production/shoots"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Shoot Calendar
        </Link>
      </div>

      <PageHeader
        eyebrow={`${shoot.brandId} · ${shoot.brandName} · ${shoot.shootType}`}
        title={shoot.title}
        description={shoot.location}
        actions={<StatusBadge status={shoot.status} />}
      />

      {conflicts.length > 0 ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-orange-200 bg-orange-50 p-4 text-xs text-orange-900"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-orange-600" />
            Overlapping Crew Warning
          </div>
          <ul className="mt-1 space-y-1">
            {conflicts.map((c, idx) => (
              <li key={idx}>
                {c.crewName} overlaps with {c.conflictingShootTitle} ({c.conflictingBrandName}).
              </li>
            ))}
          </ul>
        </div>
      ) : null}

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
          Shoot updated and logged to auditEvents.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="space-y-5 lg:col-span-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Schedule, Shot List & Raw Footage Handoff
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Status
                </label>
                <select
                  disabled={!canEdit}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ShootStatus)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
                >
                  {SHOOT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Location
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Shot List
                </label>
                <textarea
                  rows={4}
                  disabled={!canEdit}
                  value={shotListText}
                  onChange={(e) => setShotListText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Props & Equipment
                </label>
                <textarea
                  rows={4}
                  disabled={!canEdit}
                  value={propsText}
                  onChange={(e) => setPropsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--tcu-navy)]">
                  Raw Footage Handoff Link
                </h3>
                {shoot.rawFootage?.driveUrl ? (
                  <a
                    href={shoot.rawFootage.driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
                  >
                    Open Drive <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <input
                  type="url"
                  disabled={!canEdit}
                  value={rawUrl}
                  onChange={(e) => setRawUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  placeholder="Card / folder handoff notes"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Production Notes
              </label>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>

            {canEdit ? (
              <div className="mt-5 flex justify-end border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                  {busy ? "Saving..." : "Save Shoot"}
                </button>
              </div>
            ) : null}
          </div>
        </form>

        <div className="space-y-5">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Timing & Crew</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div>
                <dt className="text-[var(--text-muted)]">Starts (IST)</dt>
                <dd className="font-medium">
                  <DateTimeDisplay value={shoot.startsAt} />
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Ends (IST)</dt>
                <dd className="font-medium">
                  <DateTimeDisplay value={shoot.endsAt} />
                </dd>
              </div>
            </dl>
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Assigned Crew ({shoot.crew.length})
              </div>
              {shoot.crew.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--text-muted)]">No crew assigned.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {shoot.crew.map((c) => (
                    <li
                      key={c.uid}
                      className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium">{c.name}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {c.responsibility}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Linked Content ({linkedContent.length})
            </h2>
            {linkedContent.length === 0 ? (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                No content items linked directly to this shoot yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {linkedContent.map((c) => (
                  <li key={c.id} className="rounded-lg border border-[var(--border-subtle)] p-2.5">
                    <Link
                      href={`/content/${c.id}`}
                      className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
                    >
                      {c.contentCode} · {c.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
