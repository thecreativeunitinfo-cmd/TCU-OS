"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Save } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { TCU_BILLING_DEFAULTS } from "@/lib/constants/tcu-billing";
import {
  DELIVERABLE_COUNTING_RULES,
  type DeliverableCountingRule,
  type OrganizationDoc,
} from "@/types/domain";

export function SettingsFormClient({
  initialSettings,
  canEdit,
}: {
  initialSettings: OrganizationDoc | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(
    initialSettings?.name ?? TCU_BILLING_DEFAULTS.organizationName,
  );
  const [tagline, setTagline] = useState(
    initialSettings?.tagline ?? TCU_BILLING_DEFAULTS.tagline,
  );
  const [timezone, setTimezone] = useState(initialSettings?.timezone ?? "Asia/Kolkata");
  const [defaultCurrency, setDefaultCurrency] = useState(
    initialSettings?.defaultCurrency ?? "INR",
  );
  const [countingRule, setCountingRule] = useState<DeliverableCountingRule>(
    initialSettings?.deliverableCountingRule ?? "CREATIVE",
  );

  // Billing, Tax & Bank details
  const [registeredAddress, setRegisteredAddress] = useState(
    initialSettings?.registeredAddress ?? TCU_BILLING_DEFAULTS.registeredAddress,
  );
  const [billingEmail, setBillingEmail] = useState(
    initialSettings?.billingEmail ?? TCU_BILLING_DEFAULTS.billingEmail,
  );
  const [billingPhone, setBillingPhone] = useState(
    initialSettings?.billingPhone ?? TCU_BILLING_DEFAULTS.billingPhone,
  );
  const [gstin, setGstin] = useState(initialSettings?.gstin ?? "");
  const [pan, setPan] = useState(initialSettings?.pan ?? "");
  const [bankAccountName, setBankAccountName] = useState(
    initialSettings?.bankAccountName ?? TCU_BILLING_DEFAULTS.bankAccountName,
  );
  const [bankNameBranch, setBankNameBranch] = useState(
    initialSettings?.bankNameBranch ?? TCU_BILLING_DEFAULTS.bankNameBranch,
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialSettings?.bankAccountNumber ?? TCU_BILLING_DEFAULTS.bankAccountNumber,
  );
  const [bankIfsc, setBankIfsc] = useState(
    initialSettings?.bankIfsc ?? TCU_BILLING_DEFAULTS.bankIfsc,
  );
  const [upiId, setUpiId] = useState(initialSettings?.upiId ?? TCU_BILLING_DEFAULTS.upiId);
  const [defaultPaymentTerms, setDefaultPaymentTerms] = useState(
    initialSettings?.defaultPaymentTerms ?? TCU_BILLING_DEFAULTS.defaultPaymentTerms,
  );
  const [signatoryLabel, setSignatoryLabel] = useState(
    initialSettings?.signatoryLabel ?? TCU_BILLING_DEFAULTS.signatoryLabel,
  );
  const [defaultInvoiceNotes, setDefaultInvoiceNotes] = useState(
    initialSettings?.defaultInvoiceNotes ?? "",
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/account/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          tagline: tagline.trim(),
          timezone: timezone.trim(),
          defaultCurrency: defaultCurrency.trim().toUpperCase(),
          deliverableCountingRule: countingRule,
          registeredAddress: registeredAddress.trim(),
          billingEmail: billingEmail.trim(),
          billingPhone: billingPhone.trim(),
          gstin: gstin.trim(),
          pan: pan.trim(),
          bankAccountName: bankAccountName.trim(),
          bankNameBranch: bankNameBranch.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          bankIfsc: bankIfsc.trim(),
          upiId: upiId.trim(),
          defaultPaymentTerms: defaultPaymentTerms.trim(),
          signatoryLabel: signatoryLabel.trim(),
          defaultInvoiceNotes: defaultInvoiceNotes.trim(),
        }),
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Failed to update organization settings.");
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Organization Settings"
        description="Workspace defaults for The Creative Unit: locale, deliverable counting, GST/PAN, and Bank/UPI remittance details for invoices."
      />

      <form onSubmit={handleSave} className="max-w-3xl space-y-5">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
          >
            {error}
          </div>
        ) : null}

        {saved ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <Check className="h-4 w-4" />
            Organization settings saved and recorded in the audit trail.
          </div>
        ) : null}

        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-6 shadow-2xs">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Workspace Identity &amp; Locale
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            All timestamps are stored in UTC in Firestore and displayed in the configured timezone.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="orgName"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Organization Name
              </label>
              <input
                id="orgName"
                type="text"
                disabled={!canEdit}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label
                htmlFor="tagline"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Invoice Header Tagline
              </label>
              <input
                id="tagline"
                type="text"
                disabled={!canEdit}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label
                htmlFor="timezone"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Display Timezone
              </label>
              <input
                id="timezone"
                type="text"
                disabled={!canEdit}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label
                htmlFor="currency"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Default Currency
              </label>
              <input
                id="currency"
                type="text"
                maxLength={3}
                disabled={!canEdit}
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="countingRule"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Deliverable Counting Rule
              </label>
              <select
                id="countingRule"
                disabled={!canEdit}
                value={countingRule}
                onChange={(e) => setCountingRule(e.target.value as DeliverableCountingRule)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              >
                {DELIVERABLE_COUNTING_RULES.map((rule) => (
                  <option key={rule} value={rule}>
                    {rule === "CREATIVE"
                      ? "CREATIVE (1 asset = 1 deliverable)"
                      : "PER_PLATFORM (each placement counts)"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-6 shadow-2xs">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Invoice Billing, Tax &amp; Bank Remittance Details
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Prefilled from TCU Bank Details Card &amp; Business Cards. Printed on Invoice PDFs.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Registered Address
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={registeredAddress}
                onChange={(e) => setRegisteredAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Billing Email
              </label>
              <input
                type="email"
                disabled={!canEdit}
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Billing Phone
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={billingPhone}
                onChange={(e) => setBillingPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Agency GSTIN (optional)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="Leave blank if non-GST"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Agency PAN (optional)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Bank Account Name
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={bankAccountName}
                onChange={(e) => setBankAccountName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Bank &amp; Branch
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={bankNameBranch}
                onChange={(e) => setBankNameBranch(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Account Number
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                IFSC Code
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                UPI ID
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Default Payment Terms
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={defaultPaymentTerms}
                onChange={(e) => setDefaultPaymentTerms(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Signatory Label
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={signatoryLabel}
                onChange={(e) => setSignatoryLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
                Default Invoice Notes &amp; Terms
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={defaultInvoiceNotes}
                onChange={(e) => setDefaultInvoiceNotes(e.target.value)}
                placeholder="1. Invoices are payable by the due date via NEFT/RTGS/UPI..."
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm disabled:bg-[var(--bg-canvas)]"
              />
            </div>
          </div>

          {canEdit ? (
            <div className="mt-6 flex justify-end border-t border-[var(--border-subtle)] pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          ) : null}
        </div>
      </form>
    </div>
  );
}
