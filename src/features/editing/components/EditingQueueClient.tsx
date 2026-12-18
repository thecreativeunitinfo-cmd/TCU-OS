"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Film,
  LayoutGrid,
  List,
  RotateCcw,
  Send,
  UserCheck,
} from "lucide-react";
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
import type {
  ApprovalDoc,
  ApprovalReviewType,
  BrandDoc,
  ContentItemDoc,
  MemberDoc,
  ProductionTaskDoc,
} from "@/types/domain";

type EditingStage =
  | "NOT_STARTED"
  | "EDITING"
  | "INTERNAL_REVIEW"
  | "CLIENT_REVIEW"
  | "REVISION_REQUIRED"
  | "APPROVED";

const STAGE_META: { id: EditingStage; label: string; accent: string }[] = [
  { id: "NOT_STARTED", label: "Not Started", accent: "border-slate-200 bg-slate-50" },
  { id: "EDITING", label: "Editing", accent: "border-sky-200 bg-sky-50/70" },
  { id: "INTERNAL_REVIEW", label: "Internal Review", accent: "border-indigo-200 bg-indigo-50/70" },
  { id: "CLIENT_REVIEW", label: "Client Review", accent: "border-purple-200 bg-purple-50/70" },
  { id: "REVISION_REQUIRED", label: "Revision Required", accent: "border-amber-200 bg-amber-50/70" },
  { id: "APPROVED", label: "Approved", accent: "border-emerald-200 bg-emerald-50/70" },
];

interface EnrichedEditingItem {
  content: ContentItemDoc;
  stage: EditingStage;
  revisionCount: number;
  pendingApproval: ApprovalDoc | null;
  openTasks: ProductionTaskDoc[];
  isMine: boolean;
  isOverdue: boolean;
}

export function EditingQueueClient({
  currentUid,
  contents,
  approvals,
  tasks,
  brands,
  members,
  canSubmitApproval,
}: {
  currentUid: string;
  contents: ContentItemDoc[];
  approvals: ApprovalDoc[];
  tasks: ProductionTaskDoc[];
  brands: BrandDoc[];
  members: MemberDoc[];
  canSubmitApproval: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<"board" | "table">("board");
  const [myQueueOnly, setMyQueueOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [brandFilter, setBrandFilter] = useState("");
  const [search, setSearch] = useState("");

  // Submit for Review modal state
  const [submitTarget, setSubmitTarget] = useState<ContentItemDoc | null>(null);
  const [reviewType, setReviewType] = useState<ApprovalReviewType>("INTERNAL");
  const [reviewerId, setReviewerId] = useState("");
  const [draftFileId, setDraftFileId] = useState("");
  const [draftUrl, setDraftUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nowMs = Date.now();
  const todayIso = new Date().toISOString().slice(0, 10);

  const items: EnrichedEditingItem[] = useMemo(() => {
    return contents
      .filter((c) => !c.archivedAt && c.workflowStatus !== "CANCELLED" && c.workflowStatus !== "PUBLISHED")
      .map((c) => {
        const contentApprovals = approvals.filter((a) => a.contentId === c.id);
        const pendingApproval = contentApprovals.find((a) => a.status === "PENDING") ?? null;
        const revisionCount = contentApprovals.reduce(
          (max, a) => Math.max(max, a.revisionNumber),
          0,
        );
        const contentTasks = tasks.filter(
          (t) => t.contentId === c.id && t.status !== "COMPLETED",
        );

        let stage: EditingStage = "NOT_STARTED";
        if (c.workflowStatus === "APPROVED" || c.workflowStatus === "READY_TO_PUBLISH") {
          stage = "APPROVED";
        } else if (
          c.latestApprovalStatus === "REVISION_REQUIRED" ||
          c.latestApprovalStatus === "REJECTED"
        ) {
          stage = "REVISION_REQUIRED";
        } else if (pendingApproval) {
          stage = pendingApproval.reviewType === "CLIENT" ? "CLIENT_REVIEW" : "INTERNAL_REVIEW";
        } else if (c.workflowStatus === "IN_REVIEW") {
          stage = "INTERNAL_REVIEW";
        } else if (c.workflowStatus === "IN_PRODUCTION") {
          stage = "EDITING";
        } else {
          stage = "NOT_STARTED";
        }

        const isMine =
          c.ownerId === currentUid || contentTasks.some((t) => t.assigneeId === currentUid);

        const taskOverdue = contentTasks.some(
          (t) => Boolean(t.dueAt) && Date.parse(t.dueAt as string) < nowMs,
        );
        const publishOverdue = Boolean(c.targetPublishDate && c.targetPublishDate < todayIso);
        const isOverdue = stage !== "APPROVED" && (taskOverdue || publishOverdue);

        return {
          content: c,
          stage,
          revisionCount,
          pendingApproval,
          openTasks: contentTasks,
          isMine,
          isOverdue,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contents, approvals, tasks, currentUid]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (myQueueOnly && !item.isMine) return false;
      if (overdueOnly && !item.isOverdue) return false;
      if (brandFilter && item.content.brandId !== brandFilter) return false;
      if (!q) return true;
      return (
        item.content.title.toLowerCase().includes(q) ||
        item.content.contentCode.toLowerCase().includes(q) ||
        item.content.brandName.toLowerCase().includes(q) ||
        (item.content.ownerName ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, myQueueOnly, overdueOnly, brandFilter, search]);

  const stats = useMemo(() => {
    const inEditing = items.filter((i) => i.stage === "EDITING").length;
    const inReview = items.filter(
      (i) => i.stage === "INTERNAL_REVIEW" || i.stage === "CLIENT_REVIEW",
    ).length;
    const revisions = items.filter((i) => i.stage === "REVISION_REQUIRED").length;
    const overdue = items.filter((i) => i.isOverdue).length;
    return { inEditing, inReview, revisions, overdue };
  }, [items]);

  function openSubmitModal(content: ContentItemDoc) {
    setSubmitTarget(content);
    setReviewType("INTERNAL");
    setReviewerId("");
    setDraftFileId("");
    setDraftUrl("");
    setError(null);
  }

  async function handleSubmitApproval(e: FormEvent) {
    e.preventDefault();
    if (!submitTarget) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/production/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId: submitTarget.brandId,
          contentId: submitTarget.id,
          reviewType,
          ...(reviewerId ? { reviewerId } : {}),
          ...(draftFileId ? { draftFileId } : {}),
          ...(draftUrl.trim() ? { draftUrl: draftUrl.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to submit draft for review.");
        return;
      }

      setSubmitTarget(null);
      router.refresh();
    } catch {
      setError("Network error submitting for review.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: ColumnDef<EnrichedEditingItem>[] = [
    {
      key: "content",
      header: "Deliverable",
      render: (item) => (
        <div>
          <Link
            href={`/content/${item.content.id}`}
            className="font-medium text-[var(--tcu-blue)] hover:underline"
          >
            {item.content.contentCode} · {item.content.title}
          </Link>
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">
            {item.content.brandName} · {item.content.contentType}
          </div>
        </div>
      ),
    },
    {
      key: "stage",
      header: "Queue Stage",
      render: (item) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]">
            {STAGE_META.find((s) => s.id === item.stage)?.label}
          </span>
          {item.isOverdue ? (
            <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-700">
              Overdue
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "owner",
      header: "Owner / Tasks",
      render: (item) => (
        <div className="text-xs">
          <div>{item.content.ownerName ?? "Unassigned"}</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {item.openTasks.length} open task{item.openTasks.length === 1 ? "" : "s"}
          </div>
        </div>
      ),
    },
    {
      key: "revisions",
      header: "Revisions",
      render: (item) => (
        <span className="font-mono text-xs text-[var(--text-secondary)]">
          Rev {item.revisionCount}
        </span>
      ),
    },
    {
      key: "target",
      header: "Target Publish",
      render: (item) => <DateTimeDisplay value={item.content.targetPublishDate} />,
    },
    {
      key: "action",
      header: "Review Action",
      render: (item) =>
        item.pendingApproval ? (
          <Link
            href={`/production/approvals/${item.pendingApproval.id}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--tcu-blue)] hover:underline"
          >
            View {item.pendingApproval.reviewType} Review
          </Link>
        ) : canSubmitApproval && item.stage !== "APPROVED" ? (
          <button
            type="button"
            onClick={() => openSubmitModal(item.content)}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--tcu-blue)] px-2.5 py-1 text-xs font-medium text-white hover:opacity-95"
          >
            <Send className="h-3 w-3" />
            Submit Draft
          </button>
        ) : (
          <StatusBadge status={item.content.workflowStatus} />
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editing Queue"
        description="Track creative edits, revision cycles, overdue cuts, and draft uploads directly into Internal or Client Review."
        actions={
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white p-1">
            <button
              type="button"
              onClick={() => setView("board")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                view === "board"
                  ? "bg-[var(--tcu-navy)] text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Stages
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                view === "table"
                  ? "bg-[var(--tcu-navy)] text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Actively Editing"
          value={String(stats.inEditing)}
          icon={<Film className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="In Review"
          value={String(stats.inReview)}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Revision Required"
          value={String(stats.revisions)}
          icon={<RotateCcw className="h-4 w-4" />}
        />
        <KpiCard
          label="Overdue Items"
          value={String(stats.overdue)}
          icon={<Clock className="h-4 w-4" />}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by content code, title, brand, or owner..."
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

        <button
          type="button"
          onClick={() => setMyQueueOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
            myQueueOnly
              ? "border-[var(--tcu-blue)] bg-sky-50 text-[var(--tcu-blue)]"
              : "border-[var(--border-subtle)] bg-white text-[var(--text-secondary)]"
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          My Queue
        </button>

        <button
          type="button"
          onClick={() => setOverdueOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
            overdueOnly
              ? "border-rose-400 bg-rose-50 text-rose-700"
              : "border-[var(--border-subtle)] bg-white text-[var(--text-secondary)]"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Overdue Only
        </button>
      </FilterBar>

      {view === "board" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {STAGE_META.map((stage) => {
            const stageItems = filteredItems.filter((i) => i.stage === stage.id);
            return (
              <div
                key={stage.id}
                className={`flex flex-col rounded-xl border p-3 ${stage.accent}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                    {stage.label}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)] shadow-2xs">
                    {stageItems.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {stageItems.map((item) => (
                    <div
                      key={item.content.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-white p-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/content/${item.content.id}`}
                          className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--tcu-blue)]"
                        >
                          {item.content.contentCode} · {item.content.title}
                        </Link>
                        <StatusBadge status={item.content.priority} />
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span>{item.content.brandName}</span>
                        <span>·</span>
                        <span>{item.content.contentType}</span>
                        {item.revisionCount > 0 ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-800">
                            Rev {item.revisionCount}
                          </span>
                        ) : null}
                        {item.isOverdue ? (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            Overdue
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {item.content.ownerName ?? "Unassigned"}
                        </span>

                        {item.pendingApproval ? (
                          <Link
                            href={`/production/approvals/${item.pendingApproval.id}`}
                            className="text-[11px] font-semibold text-[var(--tcu-blue)] hover:underline"
                          >
                            Open Review →
                          </Link>
                        ) : canSubmitApproval && stage.id !== "APPROVED" ? (
                          <button
                            type="button"
                            onClick={() => openSubmitModal(item.content)}
                            className="inline-flex items-center gap-1 rounded bg-[var(--tcu-blue)] px-2 py-1 text-[11px] font-medium text-white hover:opacity-95"
                          >
                            <Send className="h-3 w-3" />
                            Submit Draft
                          </button>
                        ) : (
                          <Link
                            href={`/content/${item.content.id}`}
                            className="text-[11px] font-medium text-[var(--text-secondary)] hover:underline"
                          >
                            Details →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                  {stageItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-white/60 py-6 text-center text-xs text-[var(--text-muted)]">
                      No deliverables in this stage
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <DataTable
          rows={filteredItems}
          columns={columns}
          rowKey={(r) => r.content.id}
          emptyTitle="Editing queue is clear"
          emptyDescription="No content items match the selected filters."
        />
      )}

      {submitTarget ? (
        <ModalDialog
          open
          onClose={() => setSubmitTarget(null)}
          title="Submit Draft for Review"
          description="Upload a draft file to Cloudflare R2 or attach an external preview URL to start an auditable review cycle."
        >
          <form onSubmit={handleSubmitApproval} className="space-y-4">
            <div className="rounded-lg bg-[var(--bg-subtle)] p-3 text-xs">
              <div className="font-semibold text-[var(--text-primary)]">
                {submitTarget.contentCode} · {submitTarget.title}
              </div>
              <div className="mt-0.5 text-[var(--text-muted)]">{submitTarget.brandName}</div>
            </div>

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Review Stage *</label>
                <select
                  value={reviewType}
                  onChange={(e) => setReviewType(e.target.value as ApprovalReviewType)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  <option value="INTERNAL">Internal Review</option>
                  <option value="CLIENT">Client Approval</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Assign Reviewer</label>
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

            <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Upload Draft Asset (Cloudflare R2)
              </div>
              <R2FileUploader
                category="drafts"
                relatedEntityType="content"
                relatedEntityId={submitTarget.id}
                brandId={submitTarget.brandId}
                label={draftFileId ? "Replace R2 Draft" : "Upload Draft Video / File"}
                onUploaded={({ fileId }) => setDraftFileId(fileId)}
              />
              {draftFileId ? (
                <div className="font-mono text-[11px] text-emerald-700">
                  Attached File ID: {draftFileId}
                </div>
              ) : null}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                External Draft URL (Drive / Frame.io — optional if R2 uploaded)
              </label>
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubmitTarget(null)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || (!draftFileId && !draftUrl.trim())}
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
