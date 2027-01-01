"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CalendarPlus,
  Edit3,
  Plus,
  RotateCcw,
  UserPlus,
} from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { CurrencyDisplay, DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { PriorityBadge, StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  BRAND_STATUSES,
  CONTENT_TYPES,
  DELIVERABLE_COUNTING_RULES,
  ENGAGEMENT_TYPES,
  type AuditEventDoc,
  type BrandContactDoc,
  type BrandDoc,
  type BrandPackageDoc,
  type BrandStatus,
  type ContentItemDoc,
  type ContentType,
  type DeliverableCountingRule,
  type DeliverablePlanDoc,
  type EngagementType,
} from "@/types/domain";
import type { DeliverablePlanProgressSummary } from "@/features/brands/services/deliverables";

type TabId = "overview" | "content" | "deliverables" | "contacts" | "activity";

export function BrandDetailClient({
  brand,
  contentItems,
  contacts,
  packages,
  plans,
  activeProgress,
  auditEvents,
  canEdit,
  canArchive,
  canCreateContent,
  canManagePlans,
}: {
  brand: BrandDoc;
  contentItems: ContentItemDoc[];
  contacts: BrandContactDoc[];
  packages: BrandPackageDoc[];
  plans: DeliverablePlanDoc[];
  activeProgress: DeliverablePlanProgressSummary | null;
  auditEvents: AuditEventDoc[];
  canEdit: boolean;
  canArchive: boolean;
  canCreateContent: boolean;
  canManagePlans: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [pkgOpen, setPkgOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Edit brand state
  const [editName, setEditName] = useState(brand.name);
  const [editLegalName, setEditLegalName] = useState(brand.legalName ?? "");
  const [editStatus, setEditStatus] = useState<BrandStatus>(brand.status);
  const [editEngagementType, setEditEngagementType] = useState<EngagementType>(
    brand.engagementType ?? "RETAINER",
  );
  const [editPackage, setEditPackage] = useState(brand.packageName ?? "");
  const [editFeeInr, setEditFeeInr] = useState(String(Math.round(brand.monthlyFeePaise / 100)));
  const [editAdvanceReceived, setEditAdvanceReceived] = useState(Boolean(brand.advanceReceived));
  const [editAdvanceInr, setEditAdvanceInr] = useState(
    brand.advanceAmountPaise ? String(Math.round(brand.advanceAmountPaise / 100)) : "",
  );
  const [editReelCount, setEditReelCount] = useState(String(brand.reelCount ?? 0));
  const [editPostCarouselCount, setEditPostCarouselCount] = useState(
    String(brand.postCarouselCount ?? 0),
  );
  const [editStoryCount, setEditStoryCount] = useState(String(brand.storyCount ?? 0));
  const [editRenewalDate, setEditRenewalDate] = useState(brand.renewalDate ?? "");
  const [editBillingAddress, setEditBillingAddress] = useState(brand.billingAddress ?? "");
  const [editGstin, setEditGstin] = useState(brand.gstin ?? "");
  const [editPlaceOfSupply, setEditPlaceOfSupply] = useState(brand.placeOfSupply ?? "");

  // Contact form state
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactPrimary, setContactPrimary] = useState(contacts.length === 0);

  // Deliverable plan form state
  const now = new Date();
  const defaultYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const [periodStart, setPeriodStart] = useState(`${defaultYearMonth}-01`);
  const [periodEnd, setPeriodEnd] = useState(`${defaultYearMonth}-${String(lastDay).padStart(2, "0")}`);
  const [countingRule, setCountingRule] = useState<DeliverableCountingRule>("CREATIVE");
  const [reelTarget, setReelTarget] = useState("8");
  const [carouselTarget, setCarouselTarget] = useState("4");
  const [storyTarget, setStoryTarget] = useState("12");
  const [staticTarget, setStaticTarget] = useState("4");

  // Package form state
  const [pkgName, setPkgName] = useState(brand.packageName ?? "Growth");
  const [pkgFeeInr, setPkgFeeInr] = useState(String(Math.round(brand.monthlyFeePaise / 100)));
  const [pkgEffectiveFrom, setPkgEffectiveFrom] = useState(`${defaultYearMonth}-01`);

  async function handleUpdateBrand(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/brands/${brand.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          legalName: editLegalName.trim() || undefined,
          status: editStatus,
          engagementType: editEngagementType,
          packageName: editPackage.trim() || undefined,
          monthlyFeePaise: Math.round(Number(editFeeInr || 0) * 100),
          advanceReceived: editAdvanceReceived,
          advanceAmountPaise: editAdvanceReceived
            ? Math.round(Math.max(0, Number(editAdvanceInr || 0)) * 100)
            : 0,
          reelCount: Math.max(0, Number(editReelCount || 0)),
          postCarouselCount: Math.max(0, Number(editPostCarouselCount || 0)),
          storyCount: Math.max(0, Number(editStoryCount || 0)),
          renewalDate: editRenewalDate || undefined,
          billingAddress: editBillingAddress.trim() || undefined,
          gstin: editGstin.trim() || undefined,
          placeOfSupply: editPlaceOfSupply.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to update brand.");
      }
      setEditOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update brand.");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveBrand() {
    if (!window.confirm(`Archive ${brand.name}? Historical records will be preserved.`)) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/brands/${brand.id}/archive`, { method: "POST" });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to archive brand.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to archive brand.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreBrand() {
    setError(null);
    setBusy(true);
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
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore brand.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddContact(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/brands/${brand.id}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName.trim(),
          designation: contactRole.trim() || undefined,
          email: contactEmail.trim() || undefined,
          phone: contactPhone.trim() || undefined,
          isPrimary: contactPrimary,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to add contact.");
      }
      setContactName("");
      setContactRole("");
      setContactEmail("");
      setContactPhone("");
      setContactOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add contact.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePlan(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const targets: Partial<Record<ContentType, { targetCount: number; countingRule: DeliverableCountingRule }>> = {
      REEL: { targetCount: Number(reelTarget || 0), countingRule },
      CAROUSEL: { targetCount: Number(carouselTarget || 0), countingRule },
      STORY: { targetCount: Number(storyTarget || 0), countingRule },
      STATIC_POST: { targetCount: Number(staticTarget || 0), countingRule },
    };

    try {
      const res = await fetch("/api/v1/brands/deliverable-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId: brand.id,
          periodStart,
          periodEnd,
          status: "ACTIVE",
          targets,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to create deliverable plan.");
      }
      setPlanOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create deliverable plan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPackage(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/brands/${brand.id}/packages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageName: pkgName.trim(),
          effectiveFrom: pkgEffectiveFrom,
          feePaise: Math.round(Number(pkgFeeInr || 0) * 100),
          currency: "INR",
          deliverableRules: {},
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to record package.");
      }
      setPkgOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record package.");
    } finally {
      setBusy(false);
    }
  }

  const contentColumns: ColumnDef<ContentItemDoc>[] = [
    {
      key: "contentCode",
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
      key: "contentType",
      header: "Format",
      render: (c) => <span className="text-xs font-medium">{c.contentType.replaceAll("_", " ")}</span>,
    },
    {
      key: "targetPublishDate",
      header: "Target Date",
      render: (c) => <span className="text-xs tabular-nums">{c.targetPublishDate ?? c.plannedDate ?? "—"}</span>,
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

  const primaryContact = contacts.find((c) => c.isPrimary) ?? contacts[0];

  return (
    <div>
      <div className="mb-3">
        <Link
          href="/brands"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Brand Directory
        </Link>
      </div>

      <PageHeader
        eyebrow={brand.sector ?? "Client Brand"}
        title={brand.name}
        description={
          [brand.instagramHandle, brand.packageName ?? "No package assigned", brand.legalName]
            .filter(Boolean)
            .join(" · ")
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={brand.status} />
            {canEdit ? (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Brand
              </button>
            ) : null}
            {canCreateContent ? (
              <Link
                href={`/content?new=1&brandId=${brand.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                New Content
              </Link>
            ) : null}
            {canArchive && brand.status !== "ARCHIVED" ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleArchiveBrand}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Archive className="h-3.5 w-3.5" />
                {busy ? "Archiving..." : "Archive Brand"}
              </button>
            ) : null}
            {canEdit && brand.status === "ARCHIVED" ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleRestoreBrand}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {busy ? "Restoring..." : "Restore Brand"}
              </button>
            ) : null}
          </div>
        }
      />

      {brand.status === "ARCHIVED" ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
          <span>
            This brand is archived because its business engagement is completed. Historical deliverables, shoots, and invoices are preserved.
          </span>
          {canEdit ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleRestoreBrand}
              className="font-semibold text-[var(--tcu-blue)] hover:underline disabled:opacity-50"
            >
              Restore to Active
            </button>
          ) : null}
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

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-1 border-b border-[var(--border-subtle)]">
        {(
          [
            { id: "overview", label: "Overview" },
            { id: "content", label: `Content (${contentItems.length})` },
            { id: "deliverables", label: `Deliverables (${plans.length})` },
            { id: "contacts", label: `Contacts & Packages (${contacts.length})` },
            { id: "activity", label: `Activity (${auditEvents.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
              tab === t.id
                ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Monthly Fee"
              value={String(
                new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: brand.currency || "INR",
                  maximumFractionDigits: 0,
                }).format(Math.round(brand.monthlyFeePaise / 100)),
              )}
              hint={
                brand.advanceReceived
                  ? `${brand.packageName ?? "Package not set"} · Adv. ${new Intl.NumberFormat(
                      "en-IN",
                      {
                        style: "currency",
                        currency: brand.currency || "INR",
                        maximumFractionDigits: 0,
                      },
                    ).format(Math.round((brand.advanceAmountPaise ?? 0) / 100))} received`
                  : `${brand.packageName ?? "Package not set"} · No advance`
              }
              accent="blue"
            />
            <KpiCard
              label="Active Content"
              value={String(contentItems.filter((c) => c.workflowStatus !== "CANCELLED").length)}
              hint={`${contentItems.filter((c) => c.workflowStatus === "PUBLISHED").length} Published · ${brand.reelCount ?? 0}R / ${brand.postCarouselCount ?? 0}P / ${brand.storyCount ?? 0}S`}
              accent="green"
            />
            <KpiCard
              label="Monthly Delivery"
              value={
                activeProgress
                  ? `${activeProgress.totalDelivered} / ${activeProgress.totalTarget}`
                  : "No Plan"
              }
              hint={
                activeProgress
                  ? `${activeProgress.overallCompletionPercent}% complete`
                  : "Create a monthly deliverable plan"
              }
            />
            <KpiCard
              label="Primary Contact"
              value={primaryContact?.name ?? (brand.instagramHandle || "Unassigned")}
              hint={
                primaryContact?.email ??
                primaryContact?.phone ??
                (brand.sector ? `Sector: ${brand.sector}` : "Add under Contacts tab")
              }
            />
          </div>

          {brand.notes || (brand.services && brand.services.length > 0) || brand.caseStudyUrl ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Brand Profile & Scope
                </h2>
                {brand.caseStudyUrl ? (
                  <a
                    href={brand.caseStudyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
                  >
                    View Case Study on thecreativeunit.in →
                  </a>
                ) : null}
              </div>
              {brand.notes ? (
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {brand.notes}
                </p>
              ) : null}
              {brand.services && brand.services.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {brand.services.map((svc) => (
                    <span
                      key={svc}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--tcu-navy)]"
                    >
                      {svc}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {activeProgress ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Active Period Deliverables ({activeProgress.periodStart} →{" "}
                    {activeProgress.periodEnd})
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Target vs delivered progress by creative format.
                  </p>
                </div>
                {activeProgress.atRisk ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Behind Pace
                  </span>
                ) : null}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {activeProgress.items.map((item) => (
                  <div
                    key={item.contentType}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--tcu-navy)]">
                        {item.contentType.replaceAll("_", " ")}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {item.delivered} / {item.target} ({item.completionPercent}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[var(--tcu-blue)]"
                        style={{ width: `${item.completionPercent}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
                      <span>Planned: {item.planned}</span>
                      <span>In Prod: {item.inProduction}</span>
                      <span>In Review: {item.inReview}</span>
                      <span>Remaining: {item.remaining}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {tab === "content" ? (
        <DataTable
          rows={contentItems}
          columns={contentColumns}
          rowKey={(c) => c.id}
          emptyTitle="No content items for this brand yet"
          emptyDescription="Create a content item to begin planning reels, carousels, stories, or static posts."
          emptyAction={
            canCreateContent ? (
              <Link
                href={`/content?new=1&brandId=${brand.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                Create Content Item
              </Link>
            ) : null
          }
        />
      ) : null}

      {tab === "deliverables" ? (
        <div className="space-y-4">
          {canManagePlans ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPlanOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                New Monthly Plan
              </button>
            </div>
          ) : null}

          <DataTable
            rows={plans}
            rowKey={(p) => p.id}
            emptyTitle="No monthly deliverable plans"
            emptyDescription="Create a monthly deliverable plan to track committed vs delivered content targets."
            columns={[
              {
                key: "period",
                header: "Billing Period",
                render: (p) => (
                  <span className="font-semibold tabular-nums">
                    {p.periodStart} → {p.periodEnd}
                  </span>
                ),
              },
              {
                key: "targets",
                header: "Committed Targets",
                render: (p) => (
                  <div className="flex flex-wrap gap-1.5">
                    {CONTENT_TYPES.map((ct) => {
                      const t = p.targets[ct];
                      if (!t) return null;
                      return (
                        <span
                          key={ct}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium"
                        >
                          {ct}: {t.targetCount}
                        </span>
                      );
                    })}
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (p) => <StatusBadge status={p.status} />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "contacts" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Client Contacts</h2>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setContactOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <UserPlus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                  Add Contact
                </button>
              ) : null}
            </div>
            <DataTable
              rows={contacts}
              rowKey={(c) => c.id}
              emptyTitle="No client contacts"
              emptyDescription="Add the brand's primary point of contact."
              columns={[
                {
                  key: "name",
                  header: "Contact",
                  render: (c) => (
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">
                        {c.name}{" "}
                        {c.isPrimary ? (
                          <span className="ml-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[var(--tcu-blue)]">
                            PRIMARY
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {c.designation ?? "Client Contact"}
                      </div>
                    </div>
                  ),
                },
                {
                  key: "details",
                  header: "Email / Phone",
                  render: (c) => (
                    <div className="text-xs text-[var(--text-secondary)]">
                      <div>{c.email ?? "—"}</div>
                      <div>{c.phone ?? ""}</div>
                    </div>
                  ),
                },
              ]}
            />
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Effective-Dated Package History
              </h2>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setPkgOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Record Package Change
                </button>
              ) : null}
            </div>
            <DataTable
              rows={packages}
              rowKey={(p) => p.id}
              emptyTitle="No historical package changes"
              emptyDescription="Package changes are preserved with effective dates without rewriting past billing periods."
              columns={[
                {
                  key: "packageName",
                  header: "Package",
                  render: (p) => <span className="font-semibold">{p.packageName}</span>,
                },
                {
                  key: "effectiveFrom",
                  header: "Effective From",
                  render: (p) => <span className="text-xs tabular-nums">{p.effectiveFrom}</span>,
                },
                {
                  key: "feePaise",
                  header: "Fee",
                  align: "right",
                  render: (p) => <CurrencyDisplay amountPaise={p.feePaise} currency={p.currency} />,
                },
              ]}
            />
          </section>
        </div>
      ) : null}

      {tab === "activity" ? (
        <DataTable
          rows={auditEvents}
          rowKey={(a) => a.id}
          emptyTitle="No recorded activity yet"
          emptyDescription="Updates to this brand, contacts, packages, and deliverable plans appear here."
          columns={[
            {
              key: "action",
              header: "Event",
              render: (a) => <StatusBadge status={a.action} />,
            },
            {
              key: "entityType",
              header: "Entity",
              render: (a) => (
                <span className="font-mono text-xs">
                  {a.entityType} · {a.entityId}
                </span>
              ),
            },
            {
              key: "createdAt",
              header: "Timestamp (IST)",
              render: (a) => (
                <span className="text-xs text-[var(--text-secondary)]">
                  <DateTimeDisplay value={a.createdAt} />
                </span>
              ),
            },
          ]}
        />
      ) : null}

      {/* Edit Brand Modal */}
      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit ${brand.name}`}
        description="Display name updates sync across active content, invoices, and deliverable plans."
      >
        <form onSubmit={handleUpdateBrand} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Display Name
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as BrandStatus)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                {BRAND_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Legal Name
              </label>
              <input
                type="text"
                value={editLegalName}
                onChange={(e) => setEditLegalName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Renewal Date
              </label>
              <input
                type="date"
                value={editRenewalDate}
                onChange={(e) => setEditRenewalDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Engagement
              </label>
              <select
                value={editEngagementType}
                onChange={(e) => setEditEngagementType(e.target.value as EngagementType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
              >
                {ENGAGEMENT_TYPES.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Package Name
              </label>
              <select
                value={editPackage}
                onChange={(e) => setEditPackage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                <option value="">Select package</option>
                <option value="Starter">Starter</option>
                <option value="Growth">Growth</option>
                <option value="Premium">Premium</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Monthly Fee (INR ₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={editFeeInr}
                onChange={(e) => setEditFeeInr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm tabular-nums"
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
                  value={editReelCount}
                  onChange={(e) => setEditReelCount(e.target.value)}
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
                  value={editPostCarouselCount}
                  onChange={(e) => setEditPostCarouselCount(e.target.value)}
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
                  value={editStoryCount}
                  onChange={(e) => setEditStoryCount(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={editAdvanceReceived}
                onChange={(e) => setEditAdvanceReceived(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--tcu-navy)]"
              />
              Advance payment received?
            </label>
            {editAdvanceReceived ? (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--tcu-blue)]">
                  Advance Amount (INR ₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={editAdvanceInr}
                  onChange={(e) => setEditAdvanceInr(e.target.value)}
                  placeholder="e.g. 10000"
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm tabular-nums focus:border-[var(--focus-ring)] focus:outline-none"
                />
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Client Billing Address
              </label>
              <input
                type="text"
                value={editBillingAddress}
                onChange={(e) => setEditBillingAddress(e.target.value)}
                placeholder="Street, City, State - PIN"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Client GSTIN
              </label>
              <input
                type="text"
                value={editGstin}
                onChange={(e) => setEditGstin(e.target.value.toUpperCase())}
                placeholder="27XXXXX0000X1ZX"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Place of Supply
              </label>
              <input
                type="text"
                value={editPlaceOfSupply}
                onChange={(e) => setEditPlaceOfSupply(e.target.value)}
                placeholder="Maharashtra (27)"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white"
            >
              {busy ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Add Contact Modal */}
      <ModalDialog
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title="Add Client Contact"
      >
        <form onSubmit={handleAddContact} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Name
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Designation
              </label>
              <input
                type="text"
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value)}
                placeholder="Founder / Brand Manager"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Phone
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={contactPrimary}
              onChange={(e) => setContactPrimary(e.target.checked)}
            />
            Mark as primary brand contact
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setContactOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white"
            >
              {busy ? "Adding..." : "Add Contact"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* New Deliverable Plan Modal */}
      <ModalDialog
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title="Create Monthly Deliverable Plan"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Period Start
              </label>
              <input
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Period End
              </label>
              <input
                type="date"
                required
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Counting Rule
            </label>
            <select
              value={countingRule}
              onChange={(e) => setCountingRule(e.target.value as DeliverableCountingRule)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm"
            >
              {DELIVERABLE_COUNTING_RULES.map((r) => (
                <option key={r} value={r}>
                  {r === "CREATIVE" ? "CREATIVE (1 asset = 1 deliverable)" : "PER_PLATFORM"}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Reels
              </label>
              <input
                type="number"
                min="0"
                value={reelTarget}
                onChange={(e) => setReelTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Carousels
              </label>
              <input
                type="number"
                min="0"
                value={carouselTarget}
                onChange={(e) => setCarouselTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Stories
              </label>
              <input
                type="number"
                min="0"
                value={storyTarget}
                onChange={(e) => setStoryTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Static
              </label>
              <input
                type="number"
                min="0"
                value={staticTarget}
                onChange={(e) => setStaticTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setPlanOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white"
            >
              {busy ? "Creating..." : "Create Plan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Record Package Change Modal */}
      <ModalDialog
        open={pkgOpen}
        onClose={() => setPkgOpen(false)}
        title="Record Effective-Dated Package"
      >
        <form onSubmit={handleAddPackage} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
              Package Name
            </label>
            <select
              required
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            >
              <option value="Starter">Starter</option>
              <option value="Growth">Growth</option>
              <option value="Premium">Premium</option>
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Effective From
              </label>
              <input
                type="date"
                required
                value={pkgEffectiveFrom}
                onChange={(e) => setPkgEffectiveFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Fee (INR ₹)
              </label>
              <input
                type="number"
                min="0"
                required
                value={pkgFeeInr}
                onChange={(e) => setPkgFeeInr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setPkgOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white"
            >
              {busy ? "Saving..." : "Save Package"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
