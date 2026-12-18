"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { CheckCircle2, ExternalLink, RotateCcw } from "lucide-react";
import { StatusBadge } from "@/components/domain/StatusBadge";

interface PublicApprovalSnapshot {
  brandName: string;
  contentTitle: string;
  contentType: string;
  captionDraft: string | null;
  reviewType: "INTERNAL" | "CLIENT";
  status: string;
  revisionNumber: number;
  finalUrl: string | null;
  expiresAt: string;
  canRespond: boolean;
  feedback: Array<{
    id: string;
    authorName: string;
    comment: string;
    revisionNumber: number;
    createdAt: string;
  }>;
}

export function ClientSharePortalClient({
  token,
  initial,
}: {
  token: string;
  initial: PublicApprovalSnapshot;
}) {
  const [data, setData] = useState(initial);
  const [clientName, setClientName] = useState("");
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  async function submitDecision(decision: "APPROVED" | "REVISION_REQUIRED") {
    setError(null);
    if (decision === "REVISION_REQUIRED" && !feedback.trim()) {
      setError("Please share what changes you'd like before requesting a revision.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/public/approvals/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          feedback: feedback.trim() || undefined,
          clientName: clientName.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Unable to submit review.");
      }

      setData((prev) => ({
        ...prev,
        status: decision,
        canRespond: false,
        feedback: feedback.trim()
          ? [
              ...prev.feedback,
              {
                id: `local-${Date.now()}`,
                authorName: clientName.trim() || `${prev.brandName} Client`,
                comment: feedback.trim(),
                revisionNumber: prev.revisionNumber,
                createdAt: new Date().toISOString(),
              },
            ]
          : prev.feedback,
      }));
      setFeedback("");
      setDoneMessage(
        decision === "APPROVED"
          ? "Thank you! This deliverable has been marked as Approved."
          : "Revision feedback sent to The Creative Unit team.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit review.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Image
            src="/brand/tcu-logo-dark.png"
            alt="The Creative Unit"
            width={132}
            height={34}
            priority
            className="h-auto w-28"
          />
          <span className="text-xs font-medium text-[var(--text-muted)]">Client Review</span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] border-t-2 border-t-[var(--tcu-blue)] bg-white shadow-xs">
          <div className="border-b border-[var(--border-subtle)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tcu-blue)]">
                  {data.brandName}
                </p>
                <h1 className="mt-1 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {data.contentTitle}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {data.contentType.replaceAll("_", " ")} · Revision {data.revisionNumber}
                </p>
              </div>
              <StatusBadge status={data.status} />
            </div>

            {data.finalUrl ? (
              <a
                href={data.finalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--tcu-blue)] transition hover:bg-blue-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Deliverable Preview
              </a>
            ) : null}
          </div>

          {data.captionDraft ? (
            <div className="border-b border-[var(--border-subtle)] p-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Caption / Notes
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
                {data.captionDraft}
              </p>
            </div>
          ) : null}

          {data.feedback.length > 0 ? (
            <div className="border-b border-[var(--border-subtle)] p-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Feedback History
              </h2>
              <div className="mt-3 space-y-2.5">
                {data.feedback.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {item.authorName}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Rev {item.revisionNumber}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">{item.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="p-6">
            {doneMessage ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                {doneMessage}
              </div>
            ) : data.canRespond ? (
              <form onSubmit={handleFormSubmit} className="space-y-4">
                {error ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                  >
                    {error}
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="clientName"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Your Name (optional)
                  </label>
                  <input
                    id="clientName"
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g., Founder / Marketing Lead"
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--tcu-blue)] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="clientFeedback"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Feedback / Notes (required for revision)
                  </label>
                  <textarea
                    id="clientFeedback"
                    rows={3}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Share approval notes or requested edits..."
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--tcu-blue)] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitDecision("APPROVED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                    {submitting ? "Submitting..." : "Approve Deliverable"}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitDecision("REVISION_REQUIRED")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Request Revision
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                This review link is currently read-only.
              </p>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
          Shared securely by The Creative Unit · thecreativeunit.in
        </p>
      </div>
    </div>
  );
}
