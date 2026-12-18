"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Link2,
  MessageSquare,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";

const R2DownloadButton = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2DownloadButton),
  { ssr: false },
);

const R2FileUploader = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2FileUploader),
  { ssr: false },
);
import type { ApprovalDoc, ApprovalFeedbackDoc } from "@/types/domain";

export function ApprovalDetailClient({
  approval,
  feedbackHistory,
  canApprove,
}: {
  approval: ApprovalDoc;
  feedbackHistory: ApprovalFeedbackDoc[];
  canApprove: boolean;
}) {
  const router = useRouter();
  const [decisionNote, setDecisionNote] = useState("");
  const [finalFileId, setFinalFileId] = useState(approval.finalFileId ?? "");
  const [finalUrl, setFinalUrl] = useState(approval.finalUrl ?? "");
  const [deciding, setDeciding] = useState(false);

  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCopyClientLink() {
    setError(null);
    setShareNotice(null);
    setShareBusy(true);
    try {
      const res = await fetch(`/api/v1/production/approvals/${approval.id}/share-link`, {
        method: "POST",
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to generate share link.");
      }
      const json = (await res.json()) as { data?: { url: string } };
      const shareUrl = json.data?.url;
      if (shareUrl && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      setShareNotice(
        shareUrl
          ? `Client link copied: ${shareUrl}`
          : "Client review link generated.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate share link.");
    } finally {
      setShareBusy(false);
    }
  }

  async function submitDecision(decision: "APPROVED" | "REVISION_REQUIRED" | "REJECTED") {
    setError(null);
    if (decision !== "APPROVED" && !decisionNote.trim()) {
      setError("Feedback is required when requesting a revision or rejecting.");
      return;
    }

    setDeciding(true);
    try {
      const res = await fetch(`/api/v1/production/approvals/${approval.id}/decisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          ...(decisionNote.trim() ? { feedback: decisionNote.trim() } : {}),
          ...(finalFileId ? { finalFileId } : {}),
          ...(finalUrl.trim() ? { finalUrl: finalUrl.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to record decision.");
        return;
      }

      setDecisionNote("");
      router.refresh();
    } catch {
      setError("Network error recording approval decision.");
    } finally {
      setDeciding(false);
    }
  }

  async function handlePostFeedback(e: FormEvent) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setError(null);
    setPostingComment(true);
    try {
      const res = await fetch(`/api/v1/production/approvals/${approval.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentBody.trim() }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to post feedback comment.");
        return;
      }

      setCommentBody("");
      router.refresh();
    } catch {
      setError("Network error posting feedback.");
    } finally {
      setPostingComment(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/production/approvals"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--tcu-blue)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Approvals
        </Link>
      </div>

      <PageHeader
        title={`${approval.contentTitle} (Rev #${approval.revisionNumber})`}
        description={`${approval.brandName} · ${approval.reviewType === "INTERNAL" ? "Internal Creative Review" : "Client Approval"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={approval.status} />
            {approval.reviewType === "CLIENT" ? (
              <button
                type="button"
                disabled={shareBusy}
                onClick={handleCopyClientLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-canvas)] disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                {shareBusy ? "Generating..." : "Copy Client Link"}
              </button>
            ) : null}
          </div>
        }
      />

      {shareNotice ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 break-all">
          {shareNotice}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Draft & Final Creative Assets
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Submitted Draft
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {approval.draftFileId ? (
                    <R2DownloadButton fileId={approval.draftFileId} label="Download R2 Draft" />
                  ) : null}
                  {approval.draftUrl ? (
                    <a
                      href={approval.draftUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--tcu-blue)] hover:bg-[var(--bg-subtle)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open External Draft
                    </a>
                  ) : null}
                  {!approval.draftFileId && !approval.draftUrl ? (
                    <span className="text-xs text-[var(--text-muted)]">No draft link attached.</span>
                  ) : null}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Final Approved Asset
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {approval.finalFileId ? (
                    <R2DownloadButton fileId={approval.finalFileId} label="Download R2 Final" />
                  ) : null}
                  {approval.finalUrl ? (
                    <a
                      href={approval.finalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--tcu-blue)] hover:bg-[var(--bg-subtle)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open External Final
                    </a>
                  ) : null}
                  {!approval.finalFileId && !approval.finalUrl ? (
                    <span className="text-xs text-[var(--text-muted)]">
                      Pending final master attachment.
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {canApprove && approval.status === "PENDING" ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Record Review Decision
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Decisions atomically update the linked content workflow stage and append to the
                immutable audit trail.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Decision Notes (Mandatory for Revision / Reject)
                  </label>
                  <textarea
                    rows={3}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Timestamp notes, color/caption changes, or sign-off confirmation..."
                    className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 text-xs font-medium">
                      Attach Approved Final Asset (R2, optional)
                    </div>
                    <R2FileUploader
                      category="finals"
                      relatedEntityType="approval"
                      relatedEntityId={approval.id}
                      brandId={approval.brandId}
                      label={finalFileId ? "Replace R2 Final" : "Upload Final Asset"}
                      onUploaded={({ fileId }) => setFinalFileId(fileId)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      External Final URL (optional)
                    </label>
                    <input
                      type="url"
                      value={finalUrl}
                      onChange={(e) => setFinalUrl(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={deciding}
                    onClick={() => void submitDecision("APPROVED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={deciding}
                    onClick={() => void submitDecision("REVISION_REQUIRED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Request Revision
                  </button>
                  <button
                    type="button"
                    disabled={deciding}
                    onClick={() => void submitDecision("REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <MessageSquare className="h-4 w-4 text-[var(--tcu-blue)]" />
              Append-Only Feedback History ({feedbackHistory.length})
            </h2>

            <div className="mt-4 space-y-3">
              {feedbackHistory.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
                  No feedback entries logged across revisions yet.
                </div>
              ) : (
                feedbackHistory.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {fb.authorName ?? fb.authorId}
                        </span>
                        {fb.decision ? <StatusBadge status={fb.decision} /> : null}
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        <DateTimeDisplay value={fb.createdAt} />
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                      {fb.body}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handlePostFeedback} className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Add Follow-up Note
              </label>
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Add timestamped creative note or clarification..."
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={postingComment || !commentBody.trim()}
                  className="rounded-lg bg-[var(--tcu-navy)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50"
                >
                  {postingComment ? "Posting..." : "Post Feedback"}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Approval Metadata
            </h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Brand</dt>
                <dd className="font-medium">
                  <Link href={`/brands/${approval.brandId}`} className="text-[var(--tcu-blue)] hover:underline">
                    {approval.brandName}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Content Item</dt>
                <dd className="font-medium">
                  <Link href={`/content/${approval.contentId}`} className="text-[var(--tcu-blue)] hover:underline">
                    Open Content →
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Review Stage</dt>
                <dd className="font-medium">{approval.reviewType}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Revision</dt>
                <dd className="font-mono font-semibold">#{approval.revisionNumber}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Submitted By</dt>
                <dd>{approval.submittedByName ?? approval.submittedById}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Submitted At</dt>
                <dd>
                  <DateTimeDisplay value={approval.submittedAt} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Assigned Reviewer</dt>
                <dd>{approval.reviewerName ?? "Unassigned"}</dd>
              </div>
              {approval.decidedAt ? (
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Decided At</dt>
                  <dd>
                    <DateTimeDisplay value={approval.decidedAt} />
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
