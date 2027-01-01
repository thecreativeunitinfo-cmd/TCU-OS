"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, CreditCard, Download, Printer, RotateCcw, Send } from "lucide-react";
import { CurrencyDisplay, DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { parseMajorToPaise } from "@/lib/money/paise";
import type { InvoiceDoc, PaymentDoc } from "@/types/domain";

const ModalDialog = nextDynamic(
  () => import("@/components/ui/ModalDialog").then((m) => m.ModalDialog),
  { ssr: false },
);

const R2FileUploader = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2FileUploader),
  { ssr: false },
);

const R2DownloadButton = nextDynamic(
  () => import("@/features/files/components/R2FileTransfer").then((m) => m.R2DownloadButton),
  { ssr: false },
);

export function InvoiceDetailClient({
  invoice,
  payments,
  canUpdate,
}: {
  invoice: InvoiceDoc;
  payments: PaymentDoc[];
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueDueLocal, setIssueDueLocal] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payInr, setPayInr] = useState(String((invoice.outstandingPaise / 100).toFixed(2)));
  const [payLocal, setPayLocal] = useState(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  );
  const [payMethod, setPayMethod] = useState("UPI");
  const [payRef, setPayRef] = useState("");
  const [proofFileId, setProofFileId] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");

  const [refundTarget, setRefundTarget] = useState<PaymentDoc | null>(null);
  const [refundInr, setRefundInr] = useState("");
  const [refundRef, setRefundRef] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openPaymentModal() {
    setError(null);
    setPayInr((invoice.outstandingPaise / 100).toFixed(2));
    setIdempotencyKey(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    );
    setPayOpen(true);
  }

  async function handleIssue(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/finance/invoices/${invoice.id}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dueAt: new Date(issueDueLocal).toISOString(),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to issue invoice.");
        return;
      }
      setIssueOpen(false);
      router.refresh();
    } catch {
      setError("Network error issuing invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const amountPaise = parseMajorToPaise(payInr);
      const res = await fetch(`/api/v1/finance/invoices/${invoice.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountPaise,
          currency: invoice.currency,
          paidAt: new Date(payLocal).toISOString(),
          method: payMethod.trim(),
          transactionReference: payRef.trim(),
          ...(proofFileId ? { proofFileId } : {}),
          idempotencyKey,
          ...(payNotes.trim() ? { notes: payNotes.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to record payment.");
        return;
      }
      setPayOpen(false);
      setPayRef("");
      setProofFileId("");
      setPayNotes("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRefund(e: FormEvent) {
    e.preventDefault();
    if (!refundTarget) return;
    setError(null);
    setBusy(true);
    try {
      const amountPaise = parseMajorToPaise(refundInr);
      const idem =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `ref-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch(`/api/v1/finance/invoices/${invoice.id}/refunds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: refundTarget.id,
          amountPaise,
          refundedAt: new Date().toISOString(),
          method: refundTarget.method,
          transactionReference: refundRef.trim(),
          reason: refundReason.trim(),
          idempotencyKey: idem,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to record refund.");
        return;
      }
      setRefundTarget(null);
      setRefundRef("");
      setRefundReason("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record refund.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteInvoice() {
    if (
      !window.confirm(
        `Delete invoice ${invoice.invoiceNumber} (${invoice.brandName})? This also removes its linked payment entries.`,
      )
    ) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/finance/invoices/${invoice.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        throw new Error(json.error?.message || "Could not delete invoice.");
      }
      router.push("/finance");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete invoice.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/finance"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--tcu-blue)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Finance
        </Link>
      </div>

      <PageHeader
        title={`${invoice.invoiceNumber} · ${invoice.brandName}`}
        description={`Billing Period: ${invoice.billingPeriodStart} to ${invoice.billingPeriodEnd}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={invoice.status} />
            <a
              href={`/api/v1/finance/invoices/${invoice.id}/pdf`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
              Export PDF
            </a>
            <Link
              href={`/finance/invoices/${invoice.id}/print`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <Printer className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
              Print View
            </Link>
            {canUpdate ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteInvoice()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6C7CA] bg-white px-3 py-2 text-xs font-medium text-[#8C2F39] transition hover:bg-[#F8ECEC] disabled:opacity-60"
              >
                Delete
              </button>
            ) : null}
            {invoice.invoiceFileId ? (
              <R2DownloadButton fileId={invoice.invoiceFileId} label="Attached PDF" />
            ) : null}
            {canUpdate && invoice.status === "DRAFT" ? (
              <button
                type="button"
                onClick={() => setIssueOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-blue)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
              >
                <Send className="h-3.5 w-3.5" />
                Issue Invoice
              </button>
            ) : null}
            {canUpdate &&
            (invoice.status === "ISSUED" ||
              invoice.status === "PARTIALLY_PAID" ||
              invoice.status === "OVERDUE") &&
            invoice.outstandingPaise > 0 ? (
              <button
                type="button"
                onClick={openPaymentModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Record Payment
              </button>
            ) : null}
          </div>
        }
      />

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Line Items</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[10.5px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit Amount</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {invoice.lineItems.map((line, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2.5 font-medium">{line.description}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{line.quantity}</td>
                      <td className="px-3 py-2.5 text-right">
                        <CurrencyDisplay
                          amountPaise={line.unitAmountPaise}
                          currency={invoice.currency}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">
                        <CurrencyDisplay
                          amountPaise={line.lineTotalPaise}
                          currency={invoice.currency}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Subtotal</span>
                <CurrencyDisplay amountPaise={invoice.subtotalPaise} currency={invoice.currency} />
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Tax / GST</span>
                <CurrencyDisplay amountPaise={invoice.taxPaise} currency={invoice.currency} />
              </div>
              <div className="flex justify-between text-sm font-bold text-[var(--tcu-navy)]">
                <span>Grand Total</span>
                <CurrencyDisplay amountPaise={invoice.totalPaise} currency={invoice.currency} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Payment & Refund Ledger ({payments.length})
            </h2>

            {payments.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
                No payments recorded yet.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {p.status === "REFUNDED" ? "-" : ""}
                          <CurrencyDisplay amountPaise={p.amountPaise} currency={p.currency} />
                        </span>
                        <StatusBadge status={p.status} />
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {p.method} · {p.transactionReference}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                        <DateTimeDisplay value={p.paidAt} />
                        {p.notes ? ` · ${p.notes}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {p.proofFileId ? (
                        <R2DownloadButton fileId={p.proofFileId} label="Proof" />
                      ) : null}
                      {canUpdate && p.status === "SUCCESS" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRefundTarget(p);
                            setRefundInr((p.amountPaise / 100).toFixed(2));
                          }}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Refund
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Collection Balance
            </h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Invoice Total</dt>
                <dd className="font-semibold">
                  <CurrencyDisplay amountPaise={invoice.totalPaise} currency={invoice.currency} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Paid to Date</dt>
                <dd className="font-semibold text-emerald-700">
                  <CurrencyDisplay amountPaise={invoice.paidPaise} currency={invoice.currency} />
                </dd>
              </div>
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-bold">
                <dt>Outstanding</dt>
                <dd className={invoice.outstandingPaise > 0 ? "text-amber-700" : "text-emerald-700"}>
                  <CurrencyDisplay
                    amountPaise={invoice.outstandingPaise}
                    currency={invoice.currency}
                  />
                </dd>
              </div>
              <div className="flex justify-between pt-2">
                <dt className="text-[var(--text-muted)]">Issued At</dt>
                <dd>
                  <DateTimeDisplay value={invoice.issuedAt} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Due At</dt>
                <dd>
                  <DateTimeDisplay value={invoice.dueAt} />
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {issueOpen ? (
        <ModalDialog
          open
          onClose={() => setIssueOpen(false)}
          title="Issue Invoice"
          description="Issuing locks draft edits and records the official due date and audit event."
        >
          <form onSubmit={handleIssue} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Payment Due Date & Time *</label>
              <input
                type="datetime-local"
                required
                value={issueDueLocal}
                onChange={(e) => setIssueDueLocal(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIssueOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {busy ? "Issuing..." : "Issue Invoice"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {payOpen ? (
        <ModalDialog
          open
          onClose={() => setPayOpen(false)}
          title="Record Payment"
          description="Processed in an idempotent Firestore transaction so network retries cannot double-post."
        >
          <form onSubmit={handleRecordPayment} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Amount ({invoice.currency}) *</label>
                <input
                  required
                  value={payInr}
                  onChange={(e) => setPayInr(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Paid At *</label>
                <input
                  type="datetime-local"
                  required
                  value={payLocal}
                  onChange={(e) => setPayLocal(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Method *</label>
                <input
                  required
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  placeholder="UPI / NEFT / RTGS"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Transaction Reference *</label>
                <input
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="UTR / UPI Ref"
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 text-xs font-medium">Payment Proof (Cloudflare R2, optional)</div>
              <R2FileUploader
                category="receipts"
                relatedEntityType="invoice"
                relatedEntityId={invoice.id}
                brandId={invoice.brandId}
                label={proofFileId ? "Replace Proof" : "Upload Payment Screenshot / Advice"}
                onUploaded={({ fileId }) => setProofFileId(fileId)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <input
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div className="rounded bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-muted)]">
              Idempotency Key: {idempotencyKey}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? "Recording..." : "Confirm Payment"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {refundTarget ? (
        <ModalDialog
          open
          onClose={() => setRefundTarget(null)}
          title="Record Refund / Credit Adjustment"
          description="Appends an explicit REFUNDED ledger entry without altering the original payment receipt."
        >
          <form onSubmit={handleRefund} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium">
                Refund Amount ({refundTarget.currency}) *
              </label>
              <input
                required
                value={refundInr}
                onChange={(e) => setRefundInr(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Refund Reference *</label>
              <input
                required
                value={refundRef}
                onChange={(e) => setRefundRef(e.target.value)}
                placeholder="CREDIT-NOTE-001"
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reason *</label>
              <textarea
                required
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Recording..." : "Confirm Refund"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
