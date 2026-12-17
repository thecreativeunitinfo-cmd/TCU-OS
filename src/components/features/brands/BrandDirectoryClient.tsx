"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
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

export function BrandDirectoryClient({
  initialBrands,
  canCreate,
  openNewByDefault = false,
}: {
  initialBrands: BrandDoc[];
  canCreate: boolean;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | BrandStatus>("ALL");
  const [engagementFilter, setEngagementFilter] = useState<"ALL" | EngagementType>("ALL");
  const [modalOpen, setModalOpen] = useState(openNewByDefault && canCreate);

  // Add brand form state
  const [brandCode, setBrandCode] = useState("");
  const [name, setName] = useState("");
  const [packageName, setPackageName] = useState("Growth");
  const [engagementType, setEngagementType] = useState<EngagementType>("RETAINER");
  const [monthlyFeeInr, setMonthlyFeeInr] = useState("45000");
  const [status, setStatus] = useState<BrandStatus>("ONBOARDING");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialBrands.filter((brand) => {
      if (statusFilter !== "ALL" && brand.status !== statusFilter) return false;
      const eng = brand.engagementType ?? "RETAINER";
      if (engagementFilter !== "ALL" && eng !== engagementFilter) return false;
      if (!q) return true;
      return (
        brand.brandCode.toLowerCase().includes(q) ||
        brand.name.toLowerCase().includes(q) ||
        (brand.sector ?? "").toLowerCase().includes(q) ||
        (brand.instagramHandle ?? "").toLowerCase().includes(q) ||
        (brand.packageName ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialBrands, search, statusFilter, engagementFilter]);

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
          brandCode: brandCode.trim().toUpperCase(),
          name: name.trim(),
          packageName: packageName.trim() || undefined,
          engagementType,
          monthlyFeePaise: Math.round(feeRupees * 100),
          currency: "INR",
          status,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Failed to create brand.");
      }

      setBrandCode("");
      setName("");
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
          <BrandAvatar code={b.brandCode} />
          <div>
            <div className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--tcu-blue)] group-hover:underline">
              {b.name}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {[b.sector, b.instagramHandle].filter(Boolean).join(" · ") ||
                b.legalName ||
                `ID: ${b.brandCode}`}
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
          </div>
        );
      },
    },
    {
      key: "monthlyFeePaise",
      header: "Monthly Retainer",
      align: "right",
      render: (b) => (
        <span className="font-semibold text-[var(--text-primary)]">
          <CurrencyDisplay amountPaise={b.monthlyFeePaise} currency={b.currency} />
        </span>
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
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Client Portfolio"
        title="Brand Directory"
        description="Manage client brands, monthly retainer packages, and onboarding status across The Creative Unit."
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

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by brand name, code (BR01), or package..."
        resultCount={`Showing ${filteredBrands.length} of ${initialBrands.length} brands`}
        hasActiveFilters={Boolean(search) || statusFilter !== "ALL" || engagementFilter !== "ALL"}
        onClear={() => {
          setSearch("");
          setStatusFilter("ALL");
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
          <option value="RETAINER">Retainer</option>
          <option value="FREELANCE">Freelance</option>
          <option value="PROJECT">Project</option>
        </select>
        <div className="flex flex-wrap items-center gap-1">
          {(["ALL", ...BRAND_STATUSES] as const).map((st) => {
            const selected = statusFilter === st;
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
                {st === "ALL" ? "All" : st}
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
            ? "Connect Firebase Admin credentials in .env.local and run `npm run seed` to populate BR01–BR10, or click Add Brand."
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
        description="Assign a stable uppercase Brand Code (e.g., BR11) and monthly retainer baseline."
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
                htmlFor="brandCode"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Brand Code
              </label>
              <input
                id="brandCode"
                type="text"
                required
                value={brandCode}
                onChange={(e) => setBrandCode(e.target.value.toUpperCase())}
                placeholder="BR11"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase focus:border-[var(--focus-ring)] focus:outline-none"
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

          <div>
            <label
              htmlFor="brandName"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
            >
              Brand Display Name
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
              <input
                id="packageName"
                type="text"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="Growth"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              />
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
