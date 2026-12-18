"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MailPlus, UserPlus } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  EMPLOYMENT_TYPES,
  ROLES,
  type EmploymentType,
  type InvitationDoc,
  type MemberDoc,
  type Role,
} from "@/types/domain";

export function TeamDirectoryClient({
  initialMembers,
  initialInvitations,
  canInvite,
  openInviteByDefault = false,
}: {
  initialMembers: MemberDoc[];
  initialInvitations: InvitationDoc[];
  canInvite: boolean;
  openInviteByDefault?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"members" | "invitations">("members");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");
  const [employmentFilter, setEmploymentFilter] = useState<"ALL" | EmploymentType>("ALL");
  const [inviteOpen, setInviteOpen] = useState(openInviteByDefault && canInvite);

  // Invite form state
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<Role>("ACCOUNT_MANAGER");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("IN_HOUSE");
  const [specialty, setSpecialty] = useState("");
  const [assignedBrandsText, setAssignedBrandsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialMembers.filter((m) => {
      const emp = m.employmentType ?? (m.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE");
      if (roleFilter !== "ALL" && m.role !== roleFilter) return false;
      if (employmentFilter !== "ALL" && emp !== employmentFilter) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.specialty ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialMembers, search, roleFilter, employmentFilter]);

  const filteredInvitations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialInvitations.filter((inv) => {
      const emp = inv.employmentType ?? (inv.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE");
      if (roleFilter !== "ALL" && inv.role !== roleFilter) return false;
      if (employmentFilter !== "ALL" && emp !== employmentFilter) return false;
      if (!q) return true;
      return (
        inv.displayName.toLowerCase().includes(q) ||
        inv.email.toLowerCase().includes(q) ||
        (inv.specialty ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialInvitations, search, roleFilter, employmentFilter]);

  async function handleInviteSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const assignedBrandIds = assignedBrandsText
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    try {
      const res = await fetch("/api/v1/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          displayName: displayName.trim(),
          role,
          employmentType,
          specialty: specialty.trim() || undefined,
          assignedBrandIds,
          expiresInDays: 7,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Failed to create invitation.");
      }

      setEmail("");
      setDisplayName("");
      setSpecialty("");
      setAssignedBrandsText("");
      setInviteOpen(false);
      setActiveTab("invitations");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  const memberColumns: ColumnDef<MemberDoc>[] = [
    {
      key: "displayName",
      header: "Member",
      render: (m) => (
        <div>
          <div className="font-semibold text-[var(--text-primary)]">{m.displayName}</div>
          <div className="text-xs text-[var(--text-secondary)]">{m.email}</div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role & Engagement",
      render: (m) => {
        const emp = m.employmentType ?? (m.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE");
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-semibold text-[var(--tcu-navy)]">
              {m.role.replaceAll("_", " ")}
            </span>
            {emp === "FREELANCE" ? (
              <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Freelance{m.specialty ? ` · ${m.specialty}` : ""}
              </span>
            ) : m.specialty ? (
              <span className="text-xs text-[var(--text-muted)]">{m.specialty}</span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "assignedBrandIds",
      header: "Brand Scope",
      render: (m) =>
        m.assignedBrandIds.length > 0 ? (
          <span className="font-mono text-xs text-[var(--text-primary)]">
            {m.assignedBrandIds.join(", ")}
          </span>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">All / Role Policy</span>
        ),
    },
    {
      key: "isActive",
      header: "Status",
      render: (m) => <StatusBadge status={m.isActive ? "ACTIVE" : "ARCHIVED"} />,
    },
  ];

  const inviteColumns: ColumnDef<InvitationDoc>[] = [
    {
      key: "email",
      header: "Invitee",
      render: (inv) => (
        <div>
          <div className="font-semibold text-[var(--text-primary)]">{inv.displayName}</div>
          <div className="text-xs text-[var(--text-secondary)]">{inv.email}</div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Target Role & Engagement",
      render: (inv) => {
        const emp = inv.employmentType ?? (inv.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE");
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-semibold text-[var(--tcu-navy)]">
              {inv.role.replaceAll("_", " ")}
            </span>
            {emp === "FREELANCE" ? (
              <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Freelance{inv.specialty ? ` · ${inv.specialty}` : ""}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "expiresAt",
      header: "Expires",
      render: (inv) => (
        <span className="text-xs text-[var(--text-secondary)]">
          <DateTimeDisplay value={inv.expiresAt} />
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => <StatusBadge status={inv.status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Access & Permissions"
        title="Team & Access"
        description="Invitation-only TCU team memberships, RBAC roles, and assigned brand access boundaries."
        actions={
          canInvite ? (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--tcu-navy-hover)]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
              Invite Member
            </button>
          ) : null
        }
      />

      {canInvite ? (
        <div className="mb-4 flex items-center gap-1 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === "members"
                ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Team Members ({initialMembers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("invitations")}
            className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === "invitations"
                ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Invitations ({initialInvitations.length})
          </button>
        </div>
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, email, or role..."
        resultCount={
          activeTab === "members"
            ? `${filteredMembers.length} members`
            : `${filteredInvitations.length} invitations`
        }
        hasActiveFilters={Boolean(search) || roleFilter !== "ALL" || employmentFilter !== "ALL"}
        onClear={() => {
          setSearch("");
          setRoleFilter("ALL");
          setEmploymentFilter("ALL");
        }}
      >
        <div className="flex flex-wrap items-center gap-1">
          {(["ALL", ...EMPLOYMENT_TYPES] as const).map((emp) => (
            <button
              key={emp}
              type="button"
              onClick={() => setEmploymentFilter(emp)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                employmentFilter === emp
                  ? "bg-[var(--tcu-navy)] text-white"
                  : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {emp === "ALL" ? "All" : emp === "IN_HOUSE" ? "In-House" : "Freelance"}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "ALL" | Role)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none"
        >
          <option value="ALL">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </FilterBar>

      {activeTab === "members" ? (
        <DataTable rows={filteredMembers} columns={memberColumns} rowKey={(m) => m.uid} />
      ) : (
        <DataTable
          rows={filteredInvitations}
          columns={inviteColumns}
          rowKey={(inv) => inv.id}
          emptyTitle="No invitations found"
          emptyDescription="Invite internal team members so they can register via /signup."
          emptyAction={
            canInvite ? (
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)]"
              >
                <MailPlus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                Send First Invitation
              </button>
            ) : null
          }
        />
      )}

      <ModalDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        description="Creates a 7-day pending invitation. The teammate activates it by signing up at /signup."
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="inviteName"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
            >
              Full Name
            </label>
            <input
              id="inviteName"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Tannu Malick"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="inviteEmail"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
            >
              Work Email
            </label>
            <input
              id="inviteEmail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@thecreativeunit.in"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inviteRole"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Role
              </label>
              <select
                id="inviteRole"
                value={role}
                onChange={(e) => {
                  const nextRole = e.target.value as Role;
                  setRole(nextRole);
                  if (nextRole === "FREELANCER") {
                    setEmploymentType("FREELANCE");
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="employmentType"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
              >
                Engagement Type
              </label>
              <select
                id="employmentType"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                <option value="IN_HOUSE">In-House Team</option>
                <option value="FREELANCE">Freelance / Contractor</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="specialty"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
            >
              Specialty / Craft (optional)
            </label>
            <input
              id="specialty"
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g., Video Editor, Cinematographer, Motion Designer"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="assignedBrands"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
            >
              Assigned Brand IDs (optional, comma-separated)
            </label>
            <input
              id="assignedBrands"
              type="text"
              value={assignedBrandsText}
              onChange={(e) => setAssignedBrandsText(e.target.value)}
              placeholder="Comma-separated brand IDs"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm uppercase focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Create Invitation"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
