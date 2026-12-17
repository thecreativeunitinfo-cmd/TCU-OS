"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Save } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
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
  const [name, setName] = useState(initialSettings?.name ?? "The Creative Unit");
  const [timezone, setTimezone] = useState(initialSettings?.timezone ?? "Asia/Kolkata");
  const [defaultCurrency, setDefaultCurrency] = useState(
    initialSettings?.defaultCurrency ?? "INR",
  );
  const [countingRule, setCountingRule] = useState<DeliverableCountingRule>(
    initialSettings?.deliverableCountingRule ?? "CREATIVE",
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
      const res = await fetch("/api/v1/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          timezone: timezone.trim(),
          defaultCurrency: defaultCurrency.trim().toUpperCase(),
          deliverableCountingRule: countingRule,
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
        description="Workspace defaults for The Creative Unit: display timezone, currency, and deliverable counting semantics."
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
            Workspace Identity & Locale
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

            <div>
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
