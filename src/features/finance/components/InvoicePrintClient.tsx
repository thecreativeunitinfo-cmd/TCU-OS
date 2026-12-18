"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { CurrencyDisplay, DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { TCU_BILLING_DEFAULTS } from "@/lib/constants/tcu-billing";
import type { BrandDoc, InvoiceDoc, OrganizationDoc, PaymentDoc } from "@/types/domain";

export function InvoicePrintClient({
  invoice,
  brand,
  organization,
  payments,
}: {
  invoice: InvoiceDoc;
  brand: BrandDoc | null;
  organization: OrganizationDoc | null;
  payments: PaymentDoc[];
}) {
  const orgName = organization?.name || TCU_BILLING_DEFAULTS.organizationName;
  const tagline = organization?.tagline || TCU_BILLING_DEFAULTS.tagline;
  const registeredAddress =
    organization?.registeredAddress || TCU_BILLING_DEFAULTS.registeredAddress;
  const billingEmail = organization?.billingEmail || TCU_BILLING_DEFAULTS.billingEmail;
  const billingPhone = organization?.billingPhone || TCU_BILLING_DEFAULTS.billingPhone;
  const bankAccountName = organization?.bankAccountName || TCU_BILLING_DEFAULTS.bankAccountName;
  const bankAccountType = organization?.bankAccountType || TCU_BILLING_DEFAULTS.bankAccountType;
  const bankNameBranch = organization?.bankNameBranch || TCU_BILLING_DEFAULTS.bankNameBranch;
  const bankAccountNumber =
    organization?.bankAccountNumber || TCU_BILLING_DEFAULTS.bankAccountNumber;
  const bankIfsc = organization?.bankIfsc || TCU_BILLING_DEFAULTS.bankIfsc;
  const upiId = organization?.upiId || TCU_BILLING_DEFAULTS.upiId;
  const paymentTerms =
    invoice.paymentTerms ||
    organization?.defaultPaymentTerms ||
    TCU_BILLING_DEFAULTS.defaultPaymentTerms;
  const signatoryLabel = organization?.signatoryLabel || TCU_BILLING_DEFAULTS.signatoryLabel;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-3 print:hidden">
        <Link
          href={`/finance/invoices/${invoice.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--tcu-blue)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Invoice
        </Link>
        <div className="flex items-center gap-2">
          <a
            href={`/api/v1/finance/invoices/${invoice.id}/pdf`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-xs print:rounded-none print:border-0 print:shadow-none">
        <div className="grid h-1.5 w-full grid-cols-3">
          <div style={{ background: "var(--tcu-lime)" }} />
          <div style={{ background: "var(--tcu-blue)" }} />
          <div style={{ background: "var(--tcu-magenta)" }} />
        </div>

        <div className="space-y-8 p-6 sm:p-10">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-6 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-start">
            <div className="space-y-1.5">
              <div className="space-y-1">
                <Image
                  src="/brand/tcu-logo-dark.png"
                  alt={orgName}
                  width={168}
                  height={44}
                  priority
                  className="h-auto w-40 print:w-36"
                />
                <div className="text-xs text-[var(--text-muted)]">{tagline}</div>
              </div>
              <div className="pt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                <div>{registeredAddress}</div>
                {organization?.gstin || organization?.pan ? (
                  <div>
                    {organization?.gstin ? (
                      <>
                        GSTIN: <span className="font-mono">{organization.gstin}</span>
                      </>
                    ) : null}
                    {organization?.gstin && organization?.pan ? " · " : null}
                    {organization?.pan ? (
                      <>
                        PAN: <span className="font-mono">{organization.pan}</span>
                      </>
                    ) : null}
                  </div>
                ) : null}
                <div>
                  Email: <span className="font-mono">{billingEmail}</span> · Phone:{" "}
                  <span className="font-mono">{billingPhone}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 sm:text-right">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Tax Invoice
              </div>
              <div className="font-mono text-xl font-bold text-[var(--tcu-navy)]">
                {invoice.invoiceNumber}
              </div>
              <div>
                <StatusBadge status={invoice.status} />
              </div>
            </div>
          </div>

          {/* Bill To & Invoice Metadata */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Billed To
              </div>
              <div className="mt-2 text-sm font-bold text-[var(--tcu-navy)]">
                {brand?.legalName || invoice.brandName}
              </div>
              <div className="mt-1 space-y-0.5 text-xs text-[var(--text-secondary)]">
                {invoice.clientContactName ? <div>Attn: {invoice.clientContactName}</div> : null}
                {brand?.billingAddress ? <div>{brand.billingAddress}</div> : null}
                {brand?.gstin ? (
                  <div>
                    Client GSTIN: <span className="font-mono">{brand.gstin}</span>
                  </div>
                ) : null}
                {brand?.placeOfSupply ? <div>Place of Supply: {brand.placeOfSupply}</div> : null}
                {!brand?.billingAddress && brand?.sector ? <div>Sector: {brand.sector}</div> : null}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Invoice Metadata
              </div>
              <dl className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Billing Period</dt>
                  <dd className="font-medium tabular-nums">
                    {invoice.billingPeriodStart} – {invoice.billingPeriodEnd}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Issued Date</dt>
                  <dd className="font-medium">
                    <DateTimeDisplay value={invoice.issuedAt} />
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Due Date</dt>
                  <dd className="font-semibold">
                    <DateTimeDisplay value={invoice.dueAt} />
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Currency / Terms</dt>
                  <dd className="font-medium">
                    {invoice.currency} (₹) · {paymentTerms}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* 6-Column Line Items Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--tcu-navy)] text-[10.5px] uppercase tracking-wider text-white">
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Service / Deliverable Description</th>
                  <th className="px-4 py-3 font-semibold">SAC</th>
                  <th className="px-4 py-3 text-right font-semibold">Qty</th>
                  <th className="px-4 py-3 text-right font-semibold">Unit Rate</th>
                  <th className="px-4 py-3 text-right font-semibold">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {invoice.lineItems.map((line, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3 text-[var(--text-muted)] tabular-nums">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {line.description}
                      </div>
                      {line.details ? (
                        <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {line.details}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                      {line.sacCode || TCU_BILLING_DEFAULTS.defaultSacCode}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{line.quantity}</td>
                    <td className="px-4 py-3 text-right">
                      <CurrencyDisplay
                        amountPaise={line.unitAmountPaise}
                        currency={invoice.currency}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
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

          {/* Bank & UPI Details + Totals Breakdown */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs">
              <div className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Bank &amp; UPI Remittance Details
              </div>
              <dl className="space-y-1">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Account Name</dt>
                  <dd className="font-medium">
                    {bankAccountName} ({bankAccountType})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Bank &amp; Branch</dt>
                  <dd className="font-medium">{bankNameBranch}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Account No.</dt>
                  <dd className="font-mono font-medium">{bankAccountNumber}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">IFSC Code</dt>
                  <dd className="font-mono font-medium">{bankIfsc}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">UPI ID</dt>
                  <dd className="font-mono font-medium">{upiId}</dd>
                </div>
              </dl>
              <p className="pt-1 text-[11px] text-[var(--text-muted)]">
                Please mention{" "}
                <span className="font-mono font-semibold text-[var(--tcu-navy)]">
                  {invoice.invoiceNumber}
                </span>{" "}
                in your transfer remarks.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Subtotal</span>
                  <CurrencyDisplay amountPaise={invoice.subtotalPaise} currency={invoice.currency} />
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">
                    {invoice.taxLabel?.trim() || "Tax / GST"}
                  </span>
                  <CurrencyDisplay amountPaise={invoice.taxPaise} currency={invoice.currency} />
                </div>
                <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-bold text-[var(--tcu-navy)]">
                  <span>Invoice Total</span>
                  <CurrencyDisplay amountPaise={invoice.totalPaise} currency={invoice.currency} />
                </div>
                <div className="flex justify-between font-medium text-emerald-700">
                  <span>Paid to Date</span>
                  <span>
                    - <CurrencyDisplay amountPaise={invoice.paidPaise} currency={invoice.currency} />
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-bold text-[var(--tcu-navy)]">
                  <span>Balance Due</span>
                  <CurrencyDisplay
                    amountPaise={invoice.outstandingPaise}
                    currency={invoice.currency}
                  />
                </div>
              </div>
            </div>
          </div>

          {payments.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Payment &amp; Receipt Ledger
              </div>
              <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[10.5px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2">Date</th>
                      <th className="px-4 py-2">Method</th>
                      <th className="px-4 py-2">Reference / UTR</th>
                      <th className="px-4 py-2">Status</th>
                      <th className="px-4 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2">
                          <DateTimeDisplay value={p.paidAt} />
                        </td>
                        <td className="px-4 py-2">{p.method}</td>
                        <td className="px-4 py-2 font-mono text-[11px]">
                          {p.transactionReference}
                        </td>
                        <td className="px-4 py-2">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-4 py-2 text-right font-semibold">
                          {p.status === "REFUNDED" ? "-" : ""}
                          <CurrencyDisplay amountPaise={p.amountPaise} currency={p.currency} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="flex flex-col justify-between gap-6 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-end">
            <div className="max-w-md space-y-1">
              <div className="font-semibold text-[var(--tcu-navy)]">Notes &amp; Terms</div>
              <p className="whitespace-pre-wrap">
                {invoice.notes?.trim() ||
                  organization?.defaultInvoiceNotes?.trim() ||
                  "1. Invoices are payable by the due date via NEFT/RTGS/UPI.\n2. Final unwatermarked masters are released upon milestone settlement as per retainer agreement."}
              </p>
            </div>
            <div className="sm:text-right">
              <div className="text-[var(--text-muted)]">For {orgName}</div>
              <div className="mt-8 border-t border-[var(--border-subtle)] pt-1 font-semibold text-[var(--tcu-navy)]">
                {signatoryLabel}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
