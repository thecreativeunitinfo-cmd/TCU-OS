"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Calendar, List, MapPin, Plus, Users } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { BrandAvatar } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  SHOOT_STATUSES,
  SHOOT_TYPES,
  type BrandDoc,
  type MemberDoc,
  type ShootDoc,
  type ShootStatus,
  type ShootType,
} from "@/types/domain";
import type { CrewConflict } from "@/features/shoots/services/shoot-conflicts";

export function ShootsCalendarClient({
  initialShoots,
  brands,
  members,
  canCreate,
  openNewByDefault = false,
}: {
  initialShoots: ShootDoc[];
  brands: BrandDoc[];
  members: MemberDoc[];
  canCreate: boolean;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<"agenda" | "table">("agenda");
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ShootStatus>("ALL");
  const [crewFilter, setCrewFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(openNewByDefault && canCreate);
  const [conflicts, setConflicts] = useState<CrewConflict[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create Shoot form state
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [shootType, setShootType] = useState<ShootType>("PRODUCT");
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [location, setLocation] = useState("");
  const [selectedCrewUids, setSelectedCrewUids] = useState<string[]>([]);
  const [shotListText, setShotListText] = useState("");
  const [propsText, setPropsText] = useState("");

  const filteredShoots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialShoots.filter((s) => {
      if (brandFilter && s.brandId !== brandFilter) return false;
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (crewFilter && !s.crew.some((c) => c.uid === crewFilter)) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.brandName.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q)
      );
    });
  }, [initialShoots, search, brandFilter, statusFilter, crewFilter]);

  const agendaGroups = useMemo(() => {
    const map = new Map<string, ShootDoc[]>();
    for (const s of filteredShoots) {
      const dateKey = s.startsAt.slice(0, 10);
      const list = map.get(dateKey) ?? [];
      list.push(s);
      map.set(dateKey, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredShoots]);

  function toggleCrew(uid: string) {
    setSelectedCrewUids((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid],
    );
  }

  async function handleCreateShoot(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setConflicts([]);

    if (!startLocal || !endLocal) {
      setError("Start and end times are required.");
      return;
    }

    const startsAt = new Date(startLocal).toISOString();
    const endsAt = new Date(endLocal).toISOString();
    const crew = selectedCrewUids.map((uid) => {
      const member = members.find((m) => m.uid === uid);
      return {
        uid,
        name: member?.displayName ?? uid,
        responsibility: member?.specialty || member?.role.replaceAll("_", " ") || "Crew",
      };
    });

    const shotList = shotListText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const props = propsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/production/shoots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          title: title.trim(),
          shootType,
          startsAt,
          endsAt,
          timezone: "Asia/Kolkata",
          location: location.trim(),
          status: "SCHEDULED",
          crew,
          shotList,
          props,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to schedule shoot.");
      }

      const { data } = (await res.json()) as {
        data: { shoot: ShootDoc; conflicts: CrewConflict[] };
      };
      if (data.conflicts.length > 0) {
        setConflicts(data.conflicts);
      }

      setTitle("");
      setLocation("");
      setShotListText("");
      setPropsText("");
      setSelectedCrewUids([]);
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule shoot.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: ColumnDef<ShootDoc>[] = [
    {
      key: "title",
      header: "Shoot",
      render: (s) => (
        <Link href={`/production/shoots/${s.id}`} className="group block">
          <div className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--tcu-blue)] group-hover:underline">
            {s.title}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {s.shootType} · {s.location}
          </div>
        </Link>
      ),
    },
    {
      key: "brand",
      header: "Brand",
      render: (s) => (
        <div className="flex items-center gap-2">
          <BrandAvatar name={s.brandName} size="sm" />
          <span className="text-xs font-medium">{s.brandName}</span>
        </div>
      ),
    },
    {
      key: "startsAt",
      header: "Schedule (IST)",
      render: (s) => (
        <span className="text-xs text-[var(--text-secondary)]">
          <DateTimeDisplay value={s.startsAt} />
        </span>
      ),
    },
    {
      key: "crew",
      header: "Crew",
      render: (s) =>
        s.crew.length > 0 ? (
          <span className="text-xs text-[var(--text-primary)]">
            {s.crew.map((c) => c.name).join(", ")}
          </span>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">Unassigned</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (s) => <StatusBadge status={s.status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Production Operations"
        title="Shoot Calendar & Schedule"
        description="Coordinate on-location & studio shoots, crew assignments, shot lists, and raw footage handoffs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setView("agenda")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                  view === "agenda"
                    ? "bg-[var(--tcu-navy)] text-white"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                Agenda
              </button>
              <button
                type="button"
                onClick={() => setView("table")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                  view === "table"
                    ? "bg-[var(--tcu-navy)] text-white"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            {canCreate ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                Schedule Shoot
              </button>
            ) : null}
          </div>
        }
      />

      {conflicts.length > 0 ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-orange-200 bg-orange-50 p-4 text-xs text-orange-900"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-orange-600" />
            Crew Scheduling Conflict Detected
          </div>
          <ul className="mt-1.5 space-y-1">
            {conflicts.map((c, idx) => (
              <li key={`${c.crewUid}-${c.conflictingShootId}-${idx}`}>
                <strong>{c.crewName}</strong> is already assigned to{" "}
                <Link href={`/production/shoots/${c.conflictingShootId}`} className="underline">
                  {c.conflictingShootTitle}
                </Link>{" "}
                ({c.conflictingBrandName}).
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search shoots, locations, or brands..."
        resultCount={`Showing ${filteredShoots.length} of ${initialShoots.length} shoots`}
        hasActiveFilters={
          Boolean(search) || Boolean(brandFilter) || statusFilter !== "ALL" || Boolean(crewFilter)
        }
        onClear={() => {
          setSearch("");
          setBrandFilter("");
          setStatusFilter("ALL");
          setCrewFilter("");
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
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | ShootStatus)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Statuses</option>
          {SHOOT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by crew"
          value={crewFilter}
          onChange={(e) => setCrewFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
        >
          <option value="">All Crew</option>
          {members.map((m) => (
            <option key={m.uid} value={m.uid}>
              {m.displayName}
            </option>
          ))}
        </select>
      </FilterBar>

      {view === "table" ? (
        <DataTable
          rows={filteredShoots}
          columns={columns}
          rowKey={(s) => s.id}
          emptyTitle="No shoots scheduled"
          emptyDescription="Schedule a shoot to coordinate crew, locations, shot lists, and raw footage handoff."
        />
      ) : agendaGroups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center text-sm text-[var(--text-secondary)]">
          No shoots match the active filters.
        </div>
      ) : (
        <div className="space-y-4">
          {agendaGroups.map(([dateKey, shoots]) => (
            <div
              key={dateKey}
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                <span className="font-mono text-xs font-bold text-[var(--tcu-navy)]">
                  {dateKey}
                </span>
                <span className="text-xs text-[var(--text-muted)]">{shoots.length} shoot(s)</span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {shoots.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <BrandAvatar name={s.brandName} size="sm" />
                      <div>
                        <Link
                          href={`/production/shoots/${s.id}`}
                          className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--tcu-blue)] hover:underline"
                        >
                          {s.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                          <span>{s.brandName}</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {s.location}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {s.crew.length > 0 ? s.crew.map((c) => c.name).join(", ") : "No crew"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[var(--text-secondary)]">
                        <DateTimeDisplay value={s.startsAt} />
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Production Shoot"
        description="Assign brand, date/time, location, crew (auto-checked for overlaps), shot list, and props."
      >
        <form onSubmit={handleCreateShoot} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {error}
            </div>
          ) : null}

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
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Shoot Type
              </label>
              <select
                value={shootType}
                onChange={(e) => setShootType(e.target.value as ShootType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                {SHOOT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Shoot Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Festive Showroom Reel Shoot"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Starts At
              </label>
              <input
                type="datetime-local"
                required
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Ends At
              </label>
              <input
                type="datetime-local"
                required
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Location
            </label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., API Corner Showroom, Chhatrapati Sambhajinagar"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Assign Crew (In-House & Freelance)
            </span>
            <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--border-subtle)] p-2">
              {members.map((m) => {
                const selected = selectedCrewUids.includes(m.uid);
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => toggleCrew(m.uid)}
                    className={`rounded-md border px-2 py-1 text-xs font-medium ${
                      selected
                        ? "border-[var(--tcu-navy)] bg-[var(--tcu-navy)] text-white"
                        : "border-[var(--border-strong)] bg-white text-[var(--text-secondary)]"
                    }`}
                  >
                    {m.displayName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Shot List (one per line)
              </label>
              <textarea
                rows={3}
                value={shotListText}
                onChange={(e) => setShotListText(e.target.value)}
                placeholder={"Wide showroom entrance pan\nFabric closeup detail\nFounder intro"}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Props & Equipment (comma-separated)
              </label>
              <textarea
                rows={3}
                value={propsText}
                onChange={(e) => setPropsText(e.target.value)}
                placeholder="Gimbal, Key Light, Lapel Mic"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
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
              {submitting ? "Scheduling..." : "Schedule Shoot"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
