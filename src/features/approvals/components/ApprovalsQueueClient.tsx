"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Plus, RotateCcw, ShieldCheck, Users } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";

const R2FileUploader = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2FileUploader),
  { ssr: false },
);

const ModalDialog = nextDynamic(
  () => import("@/components/ui/ModalDialog").then((m) => m.ModalDialog),
  { ssr: false },
);
import {
  APPROVAL_STATUSES,
  type ApprovalDoc,
  type ApprovalReviewType,
  type ApprovalStatus,
  type BrandDoc,
  type ContentItemDoc,
  type MemberDoc,
} from "@/types/domain";

function formatWaitDuration(submittedAt: string): string {
  const diffMs = Math.max(0, Date.now() - Date.parse(submittedAt));
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) return `${hours}h waiting`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h waiting`;
}

export function ApprovalsQueueClient({
  initialApprovals,
  brands,
  contents,
  members,
  canCreate,
}: {
  initialApprovals: ApprovalDoc[];
  brands: BrandDoc[];
  contents: ContentItemDoc[];
  members: MemberDoc[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [queueTab, setQueueTab] = useState<ApprovalReviewType>("INTERNAL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ApprovalStatus>("PENDING");
  const [brandFilter, setBrandFilter] = useState("");
  const [search, setSearch] = useState("");

  // Submit Review modal state
  const [submitOpen, setSubmitOpen] = useState(false);
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const [contentId, setContentId] = useState("");
  const [reviewType, setReviewType] = useState<ApprovalReviewType>("INTERNAL");
  const [reviewerId, setReviewerId] = useState("");
  const [draftFileId, setDraftFileId] = useState("");
  const [draftUrl, setDraftUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const internalPending = initialApprovals.filter(
      (a) => a.reviewType === "INTERNAL" && a.status === "PENDING",
    ).length;
    const clientPending = initialApprovals.filter(
      (a) => a.reviewType === "CLIENT" && a.status === "PENDING",
    ).length;
    const revisionsRequested = initialApprovals.filter(
      (a) => a.status === "REVISION_REQUIRED",
    ).length;
    const approved = initialApprovals.filter((a) => a.status === "APPROVED").length;
    return { internalPending, clientPending, revisionsRequested, approved };
  }, [initialApprovals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialApprovals.filter((a) => {
      if (a.reviewType !== queueTab) return false;
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (brandFilter && a.brandId !== brandFilter) return false;
      if (!q) return true;
      return (
        a.contentTitle.toLowerCase().includes(q) ||
        a.brandName.toLowerCase().includes(q) ||
        (a.submittedByName ?? "").toLowerCase().includes(q) ||
        (a.reviewerName ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialApprovals, queueTab, statusFilter, brandFilter, search]);

  const availableContents = useMemo(() => {
    return contents.filter(
      (c) => (!brandId || c.brandId === brandId) && !c.archivedAt && c.workflowStatus !== "CANCELLED",
    );
  }, [contents, brandId]);

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/production/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          contentId,
          reviewType,
          ...(reviewerId ? { reviewerId } : {}),
          ...(draftFileId ? { draftFileId } : {}),
          ...(draftUrl.trim() ? { draftUrl: draftUrl.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to submit approval request.");
        return;
      }

      setSubmitOpen(false);
      setContentId("");
      setDraftFileId("");
      setDraftUrl("");
      router.refresh();
    } catch {
      setError("Network error submitting approval request.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: ColumnDef<ApprovalDoc>[] = [
    {
      key: "content",
      header: "Deliverable",
      render: (a) => (
        <div>
          <Link
            href={`/production/approvals/${a.id}`}
            className="font-medium text-[var(--tcu-blue)] hover:underline"
          >
            {a.contentTitle}
          </Link>
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">
            {a.brandName} · Revision #{a.revisionNumber}
          </div>
        </div>
      ),
    },
    {
      key: "submitted",
      header: "Submitted",
      render: (a) => (
        <div className="text-xs">
          <div>{a.submittedByName ?? a.submittedById}</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            <DateTimeDisplay value={a.submittedAt} />
          </div>
        </div>
      ),
    },
    {
      key: "reviewer",
      header: "Assigned Reviewer",
      render: (a) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {a.reviewerName ?? "Any authorized reviewer"}
        </span>
      ),
    },
    {
      key: "wait",
      header: "Queue Time",
      render: (a) =>
        a.status === "PENDING" ? (
          <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
            {formatWaitDuration(a.submittedAt)}
          </span>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">Decided</span>
        ),
    },
    {
      key: "status",
      header: "Decision",
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: "open",
      header: "Review",
      render: (a) => (
        <Link
          href={`/production/approvals/${a.id}`}
          className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Open
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals"
        description="Separate Internal Creative Review and Client Approval queues with mandatory revision notes and full feedback audit history."
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => {
                setReviewType(queueTab);
                setSubmitOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-blue)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Submit for Review
            </button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Internal Pending"
          value={String(stats.internalPending)}
          icon={<ShieldCheck className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Client Pending"
          value={String(stats.clientPending)}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Revisions Requested"
          value={String(stats.revisionsRequested)}
          icon={<RotateCcw className="h-4 w-4" />}
        />
        <KpiCard
          label="Approved Total"
          value={String(stats.approved)}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
        <button
          type="button"
          onClick={() => setQueueTab("INTERNAL")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            queueTab === "INTERNAL"
              ? "bg-[var(--tcu-navy)] text-white"
              : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Internal Review Queue
          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
            {stats.internalPending}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setQueueTab("CLIENT")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            queueTab === "CLIENT"
              ? "bg-[var(--tcu-navy)] text-white"
              : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Client Approval Queue
          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
            {stats.clientPending}
          </span>
        </button>
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search deliverable, brand, submitter, or reviewer..."
      >
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | ApprovalStatus)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="ALL">All Decisions</option>
          {APPROVAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </FilterBar>

      <DataTable
        rows={filtered}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle={`No ${queueTab === "INTERNAL" ? "internal" : "client"} approvals match`}
        emptyDescription="Submit a draft from the Editing Queue or use Submit for Review above."
      />

      {submitOpen ? (
        <ModalDialog
          open
          onClose={() => setSubmitOpen(false)}
          title="Submit Deliverable for Review"
          description="Attach a draft uploaded to Cloudflare R2 or an external preview URL."
        >
        <form onSubmit={handleSubmitReview} className="space-y-3.5">
          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Brand *</label>
              <select
                required
                value={brandId}
                onChange={(e) => {
                  setBrandId(e.target.value);
                  setContentId("");
                }}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Queue *</label>
              <select
                value={reviewType}
                onChange={(e) => setReviewType(e.target.value as ApprovalReviewType)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="INTERNAL">Internal Review</option>
                <option value="CLIENT">Client Approval</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Content Deliverable *</label>
              <select
                required
                value={contentId}
                onChange={(e) => setContentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="">Select deliverable...</option>
                {availableContents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contentCode} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reviewer</label>
              <select
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              >
                <option value="">Any authorized reviewer</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {contentId ? (
            <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3">
              <div className="text-xs font-medium">Upload Draft Asset (Cloudflare R2)</div>
              <R2FileUploader
                category="drafts"
                relatedEntityType="content"
                relatedEntityId={contentId}
                brandId={brandId}
                label={draftFileId ? "Replace R2 Draft" : "Upload Draft to R2"}
                onUploaded={({ fileId }) => setDraftFileId(fileId)}
              />
              {draftFileId ? (
                <div className="font-mono text-[11px] text-emerald-700">
                  File ID: {draftFileId}
                </div>
              ) : null}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium">
              External Draft URL (optional if R2 file uploaded)
            </label>
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubmitOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !contentId || (!draftFileId && !draftUrl.trim())}
              className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit for Review"}
            </button>
          </div>
        </form>
      </ModalDialog>
      ) : null}
    </div>
  );
}
