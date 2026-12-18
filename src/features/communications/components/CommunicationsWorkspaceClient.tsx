"use client";

import nextDynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Users,
} from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_STATUSES,
  PENDING_PARTIES,
  type BrandContactDoc,
  type BrandDoc,
  type CommunicationChannel,
  type CommunicationDoc,
  type CommunicationStatus,
  type PendingParty,
} from "@/types/domain";

const ModalDialog = nextDynamic(
  () => import("@/components/ui/ModalDialog").then((m) => m.ModalDialog),
  { ssr: false },
);

type CommTab = "ALL" | "ATTENTION" | "CLIENT" | "TCU" | "RESOLVED";

export function CommunicationsWorkspaceClient({
  initialLogs,
  brands,
  contacts,
  canCreate,
  canUpdate,
  openNewByDefault = false,
}: {
  initialLogs: CommunicationDoc[];
  brands: BrandDoc[];
  contacts: BrandContactDoc[];
  canCreate: boolean;
  canUpdate: boolean;
  openNewByDefault?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<CommTab>("ALL");
  const [brandFilter, setBrandFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState<"ALL" | CommunicationChannel>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CommunicationStatus>("ALL");
  const [search, setSearch] = useState("");

  // Create modal
  const [createOpen, setCreateOpen] = useState(openNewByDefault && canCreate);
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const [contactId, setContactId] = useState("");
  const [channel, setChannel] = useState<CommunicationChannel>("WHATSAPP");
  const [pendingFrom, setPendingFrom] = useState<PendingParty>("CLIENT");
  const [status, setStatus] = useState<CommunicationStatus>("FOLLOW_UP");
  const [occurredLocal, setOccurredLocal] = useState(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  );
  const [followUpLocal, setFollowUpLocal] = useState("");
  const [summary, setSummary] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nowMs = Date.now();
  const todayIso = new Date().toISOString().slice(0, 10);

  function isFollowUpAttention(c: CommunicationDoc): boolean {
    if (c.status === "RESOLVED" || !c.followUpAt) return false;
    return Date.parse(c.followUpAt) <= nowMs || c.followUpAt.slice(0, 10) <= todayIso;
  }

  const stats = useMemo(() => {
    const open = initialLogs.filter((c) => c.status !== "RESOLVED").length;
    const attention = initialLogs.filter((c) => isFollowUpAttention(c)).length;
    const pendingClient = initialLogs.filter(
      (c) => c.status !== "RESOLVED" && c.pendingFrom === "CLIENT",
    ).length;
    const resolved = initialLogs.filter((c) => c.status === "RESOLVED").length;
    return { open, attention, pendingClient, resolved };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialLogs.filter((c) => {
      if (tab === "ATTENTION" && !isFollowUpAttention(c)) return false;
      if (tab === "CLIENT" && (c.status === "RESOLVED" || c.pendingFrom !== "CLIENT")) return false;
      if (tab === "TCU" && (c.status === "RESOLVED" || c.pendingFrom !== "TCU")) return false;
      if (tab === "RESOLVED" && c.status !== "RESOLVED") return false;
      if (brandFilter && c.brandId !== brandFilter) return false;
      if (channelFilter !== "ALL" && c.channel !== channelFilter) return false;
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.summary.toLowerCase().includes(q) ||
        c.brandName.toLowerCase().includes(q) ||
        (c.contactName ?? "").toLowerCase().includes(q) ||
        c.channel.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLogs, tab, brandFilter, channelFilter, statusFilter, search]);

  const brandContacts = useMemo(() => {
    if (!brandId) return [];
    return contacts.filter((ct) => ct.brandId === brandId);
  }, [contacts, brandId]);

  async function handleCreateLog(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/brands/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          ...(contactId ? { contactId } : {}),
          occurredAt: new Date(occurredLocal).toISOString(),
          channel,
          summary: summary.trim(),
          pendingFrom,
          ...(followUpLocal ? { followUpAt: new Date(followUpLocal).toISOString() } : {}),
          status,
        }),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to log communication.");
        return;
      }

      setCreateOpen(false);
      setSummary("");
      setFollowUpLocal("");
      setContactId("");
      router.refresh();
    } catch {
      setError("Network error logging communication.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResolve(id: string) {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/brands/communications/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        setError(p.error?.message || "Failed to resolve log.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error resolving communication.");
    } finally {
      setBusyId(null);
    }
  }

  const columns: ColumnDef<CommunicationDoc>[] = [
    {
      key: "brand",
      header: "Brand & Contact",
      render: (c) => (
        <div>
          <Link
            href={`/brands/${c.brandId}`}
            className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
          >
            {c.brandName}
          </Link>
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {c.contactName ?? "General stakeholder"}
          </div>
        </div>
      ),
    },
    {
      key: "channel",
      header: "Channel",
      render: (c) => (
        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px]">
          {c.channel}
        </span>
      ),
    },
    {
      key: "summary",
      header: "Interaction Summary",
      render: (c) => (
        <div className="max-w-md text-xs text-[var(--text-primary)]">
          <p className="line-clamp-2">{c.summary}</p>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            Logged <DateTimeDisplay value={c.occurredAt} />
            {c.createdByName ? ` · by ${c.createdByName}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "pending",
      header: "Pending From",
      render: (c) => (
        <span
          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
            c.pendingFrom === "TCU"
              ? "bg-amber-100 text-amber-800"
              : c.pendingFrom === "CLIENT"
                ? "bg-sky-100 text-sky-800"
                : "bg-slate-100 text-slate-600"
          }`}
        >
          {c.pendingFrom}
        </span>
      ),
    },
    {
      key: "followup",
      header: "Follow-Up",
      render: (c) => {
        const overdue = isFollowUpAttention(c);
        return (
          <div className="text-xs">
            <DateTimeDisplay value={c.followUpAt} />
            {overdue ? (
              <div className="mt-0.5 text-[10px] font-semibold uppercase text-rose-600">
                Follow-up due
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.status} />,
    },
    {
      key: "actions",
      header: "Action",
      render: (c) =>
        canUpdate && c.status !== "RESOLVED" ? (
          <button
            type="button"
            disabled={busyId === c.id}
            onClick={() => void handleResolve(c.id)}
            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Resolve
          </button>
        ) : (
          <span className="text-[11px] text-[var(--text-muted)]">
            {c.resolvedAt ? <DateTimeDisplay value={c.resolvedAt} /> : "—"}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Communications"
        description="Track WhatsApp, email, call, and meeting logs, pending action owners, and overdue client follow-ups."
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-blue)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Interaction
            </button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Open Threads"
          value={String(stats.open)}
          icon={<MessageSquare className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Follow-Up Due / Overdue"
          value={String(stats.attention)}
          icon={<Clock className="h-4 w-4" />}
        />
        <KpiCard
          label="Waiting on Client"
          value={String(stats.pendingClient)}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Resolved Logs"
          value={String(stats.resolved)}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
        />
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: "ALL", label: "All Logs" },
            { id: "ATTENTION", label: `Due / Overdue (${stats.attention})` },
            { id: "CLIENT", label: "Pending Client" },
            { id: "TCU", label: "Pending TCU" },
            { id: "RESOLVED", label: "Resolved" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === item.id
                ? "bg-[var(--tcu-navy)] text-white"
                : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {item.id === "ATTENTION" && stats.attention > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            ) : null}
            {item.label}
          </button>
        ))}
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search brand, summary, contact, or channel..."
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
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value as "ALL" | CommunicationChannel)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="ALL">All Channels</option>
          {COMMUNICATION_CHANNELS.map((ch) => (
            <option key={ch} value={ch}>
              {ch}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | CommunicationStatus)}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
        >
          <option value="ALL">All Statuses</option>
          {COMMUNICATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </FilterBar>

      <DataTable
        rows={filtered}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No communication logs match"
        emptyDescription="Log a client interaction to keep pending items and follow-ups visible."
      />

      {createOpen ? (
        <ModalDialog
          open
          onClose={() => setCreateOpen(false)}
          title="Log Client Communication"
          description="Record a call, WhatsApp update, email, or meeting with follow-up ownership."
        >
          <form onSubmit={handleCreateLog} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Brand *</label>
                <select
                  required
                  value={brandId}
                  onChange={(e) => {
                    setBrandId(e.target.value);
                    setContactId("");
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
                <label className="mb-1 block text-xs font-medium">Contact Person</label>
                <select
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  <option value="">General Brand Thread</option>
                  {brandContacts.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.name}
                      {ct.designation ? ` (${ct.designation})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Channel *</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as CommunicationChannel)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {COMMUNICATION_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Pending From</label>
                <select
                  value={pendingFrom}
                  onChange={(e) => setPendingFrom(e.target.value as PendingParty)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {PENDING_PARTIES.map((pp) => (
                    <option key={pp} value={pp}>
                      {pp}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CommunicationStatus)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                >
                  {COMMUNICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Occurred At *</label>
                <input
                  type="datetime-local"
                  required
                  value={occurredLocal}
                  onChange={(e) => setOccurredLocal(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Follow-Up At</label>
                <input
                  type="datetime-local"
                  value={followUpLocal}
                  onChange={(e) => setFollowUpLocal(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Summary *</label>
              <textarea
                required
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Shared Dec Reel grid; waiting for client sign-off on Diwali campaign hooks..."
                className="w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !summary.trim()}
                className="rounded-lg bg-[var(--tcu-blue)] px-4 py-1.5 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Log Interaction"}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </div>
  );
}
