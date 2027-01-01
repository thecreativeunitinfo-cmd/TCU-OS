"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, Plus, RotateCcw } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { CurrencyDisplay } from "@/components/domain/DisplayFormatters";
import { BrandAvatar } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  BRAND_STATUSES,
  ENGAGEMENT_TYPES,
  type BrandDoc,
  type BrandStatus,
  type EngagementType,
} from "@/types/domain";

type BrandStatusFilter = "CURRENT" | "ALL" | BrandStatus;

export function BrandDirectoryClient({
  initialBrands,
  canCreate,
  canEdit = false,
  canArchive = false,
  openNewByDefault = false,
}: {
  initialBrands: BrandDoc[];
  canCreate: boolean;
  canEdit?: boolean;
  canArchive?: boolean;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<BrandStatusFilter>("CURRENT");
  const [engagementFilter, setEngagementFilter] = useState<"ALL" | EngagementType>("ALL");
  const [modalOpen, setModalOpen] = useState(openNewByDefault && canCreate);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Add brand form state
  const [name, setName] = useState("");
  const [packageName, setPackageName] = useState("Growth");
  const [engagementType, setEngagementType] = useState<EngagementType>("RETAINER");
  const [monthlyFeeInr, setMonthlyFeeInr] = useState("45000");
  const [advanceReceived, setAdvanceReceived] = useState(false);
  const [advanceAmountInr, setAdvanceAmountInr] = useState("");
  const [reelCount, setReelCount] = useState("8");
  const [postCarouselCount, setPostCarouselCount] = useState("8");
  const [storyCount, setStoryCount] = useState("15");
  const [status, setStatus] = useState<BrandStatus>("ONBOARDING");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [brandList, setBrandList] = useState<BrandDoc[]>(initialBrands);
  useEffect(() => {
    setBrandList(initialBrands);
  }, [initialBrands]);

  const archivedCount = useMemo(
    () => brandList.filter((brand) => brand.status === "ARCHIVED").length,
    [brandList],
  );

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return brandList.filter((brand) => {
      if (statusFilter === "CURRENT" && brand.status === "ARCHIVED") return false;
      if (statusFilter !== "CURRENT" && statusFilter !== "ALL" && brand.status !== statusFilter) {
        return false;
      }
      const eng = brand.engagementType ?? "RETAINER";
      if (engagementFilter !== "ALL" && eng !== engagementFilter) return false;
      if (!q) return true;
      return (
        brand.name.toLowerCase().includes(q) ||
        (brand.sector ?? "").toLowerCase().includes(q) ||
        (brand.instagramHandle ?? "").toLowerCase().includes(q) ||
        (brand.packageName ?? "").toLowerCase().includes(q)
      );
    });
  }, [brandList, search, statusFilter, engagementFilter]);

  async function handleArchiveBrand(brand: BrandDoc) {
    if (
      !window.confirm(
        `Archive ${brand.name}? Historical deliverables, shoots, and invoices will stay preserved.`,
      )
    ) {
      return;
    }
    setActionError(null);
    setRowBusyId(brand.id);
    try {
      const res = await fetch(`/api/v1/brands/${brand.id}/archive`, { method: "POST" });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to archive brand.");
      }
      setBrandList((prev) =>
        prev.map((item) => (item.id === brand.id ? { ...item, status: "ARCHIVED" } : item)),
      );
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to archive brand.");
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleRestoreBrand(brand: BrandDoc) {
    setActionError(null);
    setRowBusyId(brand.id);
    try {
      const res = await fetch(`/api/v1/brands/${brand.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ACTIVE" }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to restore brand.");
      }
      setBrandList((prev) =>
        prev.map((item) => (item.id === brand.id ? { ...item, status: "ACTIVE" } : item)),
      );
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to restore brand.");
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleCreateBrand(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const feeRupees = Number(monthlyFeeInr);
    if (!Number.isFinite(feeRupees) || feeRupees < 0) {
      setError("Monthly fee must be a valid non-negative INR amount.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          packageName: packageName.trim() || undefined,
          engagementType,
          monthlyFeePaise: Math.round(feeRupees * 100),
          advanceReceived,
          advanceAmountPaise: advanceReceived
            ? Math.round(Math.max(0, Number(advanceAmountInr || 0)) * 100)
            : 0,
          reelCount: Math.max(0, Number(reelCount || 0)),
          postCarouselCount: Math.max(0, Number(postCarouselCount || 0)),
          storyCount: Math.max(0, Number(storyCount || 0)),
          currency: "INR",
          status,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Failed to create brand.");
      }

      setName("");
      setAdvanceReceived(false);
      setAdvanceAmountInr("");
      setReelCount("8");
      setPostCarouselCount("8");
      setStoryCount("15");
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create brand.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: ColumnDef<BrandDoc>[] = [
    {
      key: "brandCode",
      header: "Brand",
      render: (b) => (
        <Link href={`/brands/${b.id}`} className="group flex items-center gap-3">
          <BrandAvatar name={b.name} />
          <div>
            <div className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--tcu-blue)] group-hover:underline">
              {b.name}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {[b.sector, b.instagramHandle].filter(Boolean).join(" · ") ||
                b.legalName ||
                b.packageName ||
                "Client Account"}
            </div>
          </div>
        </Link>
      ),
    },
    {
      key: "packageName",
      header: "Package / Model",
      render: (b) => {
        const eng = b.engagementType ?? "RETAINER";
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
              {b.packageName ?? "Unassigned"}
            </span>
            {eng === "FREELANCE" ? (
              <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                Freelance
              </span>
            ) : eng === "PROJECT" ? (
              <span className="inline-flex rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700">
                Project
              </span>
            ) : null}
            {b.reelCount !== undefined ||
            b.postCarouselCount !== undefined ||
            b.storyCount !== undefined ? (
              <div className="w-full text-[10.5px] text-[var(--text-muted)] tabular-nums">
                {b.reelCount ?? 0}R · {b.postCarouselCount ?? 0}P/C · {b.storyCount ?? 0}S
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "monthlyFeePaise",
      header: "Monthly Fee",
      align: "right",
      render: (b) => (
        <div className="text-right">
          <div className="font-semibold text-[var(--text-primary)]">
            <CurrencyDisplay amountPaise={b.monthlyFeePaise} currency={b.currency} />
          </div>
          {b.advanceReceived ? (
            <div className="text-[10.5px] font-medium text-[#265D4E]">
              Adv. <CurrencyDisplay amountPaise={b.advanceAmountPaise ?? 0} currency={b.currency} /> received
            </div>
          ) : (
            <div className="text-[10.5px] text-[var(--text-muted)]">No advance</div>
          )}
        </div>
      ),
    },
    {
      key: "renewalDate",
      header: "Renewal",
      render: (b) => (
        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
          {b.renewalDate ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (b) => <StatusBadge status={b.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right" as const,
      render: (b: BrandDoc) => {
        const isBusy = rowBusyId === b.id;
        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Link
              href={`/brands/${b.id}`}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--tcu-navy)] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)]"
            >
              Manage →
            </Link>
            {b.status === "ARCHIVED"
              ? canEdit && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRestoreBrand(b)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-canvas)] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {isBusy ? "Restoring..." : "Restore"}
                  </button>
                )
              : canArchive && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleArchiveBrand(b)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[#E6C7CA] hover:bg-[#F8ECEC] hover:text-[#8C2F39] disabled:opacity-50"
                  >
                    <Archive className="h-3 w-3" />
                    {isBusy ? "Archiving..." : "Archive"}
                  </button>
                )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Client Portfolio"
        title="Brand Directory"
        description="Manage client brands, monthly packages, deliverables, and onboarding status across The Creative Unit."
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--tcu-navy-hover)]"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
              Add Brand
            </button>
          ) : null
        }
      />

      {actionError ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
        >
          {actionError}
        </div>
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by brand name, sector, or package..."
        resultCount={`Showing ${filteredBrands.length} of ${initialBrands.length} brands`}
        hasActiveFilters={
          Boolean(search) || statusFilter !== "CURRENT" || engagementFilter !== "ALL"
        }
        onClear={() => {
          setSearch("");
          setStatusFilter("CURRENT");
          setEngagementFilter("ALL");
        }}
      >
        <select
          aria-label="Filter by engagement"
          value={engagementFilter}
          onChange={(e) => setEngagementFilter(e.target.value as "ALL" | EngagementType)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none"
        >
          <option value="ALL">All Models</option>
          <option value="RETAINER">Brand</option>
          <option value="FREELANCE">Freelance</option>
          <option value="PROJECT">Project</option>
        </select>
        <div className="flex flex-wrap items-center gap-1">
          {(["CURRENT", ...BRAND_STATUSES, "ALL"] as const).map((st) => {
            const selected = statusFilter === st;
            const label =
              st === "CURRENT"
                ? "Current"
                : st === "ALL"
                  ? "All"
                  : st === "ARCHIVED" && archivedCount > 0
                    ? `Archived (${archivedCount})`
                    : st.charAt(0) + st.slice(1).toLowerCase();
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  selected
                    ? "bg-[var(--tcu-navy)] text-white"
                    : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </FilterBar>

      <DataTable
        rows={filteredBrands}
        columns={columns}
        rowKey={(b) => b.id}
        emptyTitle={initialBrands.length === 0 ? "No brands seeded yet" : "No matching brands"}
        emptyDescription={
          initialBrands.length === 0
            ? "Connect Firebase Admin credentials in .env.local and click Add Brand to create your first client."
            : "Try clearing your search or status filter."
        }
        emptyAction={
          canCreate && initialBrands.length === 0 ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
              Create First Brand
            </button>
          ) : null
        }
      />

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Client Brand"
        description="Add a client brand name and monthly fee baseline."
      >
        <form onSubmit={handleCreateBrand} className="space-y-4">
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
              <label
                htmlFor="brandName"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Brand Name
              </label>
              <input
                id="brandName"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Aura Botanicals"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="brandStatus"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Status
              </label>
              <select
                id="brandStatus"
                value={status}
                onChange={(e) => setStatus(e.target.value as BrandStatus)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {BRAND_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="engagementType"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Engagement
              </label>
              <select
                id="engagementType"
                value={engagementType}
                onChange={(e) => setEngagementType(e.target.value as EngagementType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {ENGAGEMENT_TYPES.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="packageName"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Package
              </label>
              <select
                id="packageName"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                <option value="Starter">Starter</option>
                <option value="Growth">Growth</option>
                <option value="Premium">Premium</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="monthlyFeeInr"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Fee (INR ₹)
              </label>
              <input
                id="monthlyFeeInr"
                type="number"
                min="0"
                step="1"
                required
                value={monthlyFeeInr}
                onChange={(e) => setMonthlyFeeInr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--tcu-blue)]">
              Monthly Deliverables
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-medium text-[var(--text-secondary)]">
                  Reels
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={reelCount}
                  onChange={(e) => setReelCount(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-medium text-[var(--text-secondary)]">
                  Posts / Carousels
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={postCarouselCount}
                  onChange={(e) => setPostCarouselCount(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-medium text-[var(--text-secondary)]">
                  Stories
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={storyCount}
                  onChange={(e) => setStoryCount(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={advanceReceived}
                onChange={(e) => setAdvanceReceived(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--tcu-navy)]"
              />
              Advance payment received?
            </label>
            {advanceReceived ? (
              <div>
                <label
                  htmlFor="advanceAmountInr"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--tcu-blue)]"
                >
                  Advance Amount (INR ₹)
                </label>
                <input
                  id="advanceAmountInr"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={advanceAmountInr}
                  onChange={(e) => setAdvanceAmountInr(e.target.value)}
                  placeholder="e.g. 10000"
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
                />
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create Brand"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
