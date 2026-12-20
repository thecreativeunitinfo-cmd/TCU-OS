"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Edit3, MailPlus, Network, ShieldCheck, UserPlus, X } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { FilterBar } from "@/components/data-table/FilterBar";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { OrgChartView } from "@/features/team/components/OrgChartView";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  EMPLOYMENT_TYPES,
  PRIMARY_TCU_ROLES,
  ROLE_ACCESS_SUMMARIES,
  ROLES,
  formatRoleLabel,
  type AccessRequestDoc,
  type EmploymentType,
  type InvitationDoc,
  type MemberDoc,
  type Role,
} from "@/types/domain";

export function TeamDirectoryClient({
  initialMembers,
  initialInvitations,
  initialAccessRequests = [],
  canInvite,
  canUpdate = false,
  currentUid,
  initialTab = "members",
  openInviteByDefault = false,
}: {
  initialMembers: MemberDoc[];
  initialInvitations: InvitationDoc[];
  initialAccessRequests?: AccessRequestDoc[];
  canInvite: boolean;
  canUpdate?: boolean;
  currentUid?: string;
  initialTab?: "members" | "orgchart" | "invitations" | "requests";
  openInviteByDefault?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"members" | "orgchart" | "invitations" | "requests">(
    initialTab,
  );
  const [accessRequests, setAccessRequests] = useState<AccessRequestDoc[]>(initialAccessRequests);
  const [requestBusyId, setRequestBusyId] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const pendingRequestCount = accessRequests.filter((r) => r.status === "PENDING").length;
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");
  const [employmentFilter, setEmploymentFilter] = useState<"ALL" | EmploymentType>("ALL");
  const [inviteOpen, setInviteOpen] = useState(openInviteByDefault && canInvite);
  const [addUserOpen, setAddUserOpen] = useState(false);

  // Direct add-user form state (Owner/Admin creates account immediately)
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<Role>("EXECUTIVE_MANAGER");
  const [newUserEmployment, setNewUserEmployment] = useState<EmploymentType>("IN_HOUSE");
  const [newUserDesignation, setNewUserDesignation] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [addUserSubmitting, setAddUserSubmitting] = useState(false);
  const [addUserError, setAddUserError] = useState<string | null>(null);

  // Invite form state
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<Role>("EXECUTIVE_MANAGER");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("IN_HOUSE");
  const [specialty, setSpecialty] = useState("");
  const [assignedBrandsText, setAssignedBrandsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit member RBAC modal state
  const [editingMember, setEditingMember] = useState<MemberDoc | null>(null);
  const [editRole, setEditRole] = useState<Role>("EXECUTIVE_MANAGER");
  const [editEmployment, setEditEmployment] = useState<EmploymentType>("IN_HOUSE");
  const [editSpecialty, setEditSpecialty] = useState("");
  const [editReportsToUid, setEditReportsToUid] = useState("");
  const [editBrandsText, setEditBrandsText] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  function openEditMember(member: MemberDoc) {
    setEditingMember(member);
    setEditRole(member.role);
    setEditEmployment(
      member.employmentType ?? (member.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE"),
    );
    setEditSpecialty(member.specialty ?? "");
    setEditReportsToUid(member.reportsToUid ?? "");
    setEditBrandsText(member.assignedBrandIds.join(", "));
    setEditActive(member.isActive);
    setEditError(null);
  }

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
        formatRoleLabel(m.role).toLowerCase().includes(q) ||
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
        formatRoleLabel(inv.role).toLowerCase().includes(q) ||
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
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/v1/people/invitations", {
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

  async function handleEditMemberSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    setEditError(null);
    setEditSubmitting(true);

    const assignedBrandIds = editBrandsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch(`/api/v1/people/users/${editingMember.uid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: editRole,
          employmentType: editEmployment,
          specialty: editSpecialty.trim() ? editSpecialty.trim() : null,
          reportsToUid: editReportsToUid ? editReportsToUid : null,
          assignedBrandIds,
          isActive: editActive,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Failed to update member access.");
      }
      setEditingMember(null);
      router.refresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update member access.");
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleAddUserSubmit(e: FormEvent) {
    e.preventDefault();
    setAddUserSubmitting(true);
    setAddUserError(null);
    try {
      const res = await fetch("/api/v1/people/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newUserEmail.trim(),
          displayName: newUserName.trim(),
          password: newUserPassword,
          role: newUserRole,
          employmentType: newUserEmployment,
          ...(newUserDesignation.trim() ? { designation: newUserDesignation.trim() } : {}),
          ...(newUserPhone.trim() ? { phone: newUserPhone.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Failed to add user.");
      }
      setAddUserOpen(false);
      setNewUserEmail("");
      setNewUserName("");
      setNewUserPassword("");
      setNewUserDesignation("");
      setNewUserPhone("");
      setNewUserRole("EXECUTIVE_MANAGER");
      setNewUserEmployment("IN_HOUSE");
      router.refresh();
    } catch (err) {
      setAddUserError(err instanceof Error ? err.message : "Failed to add user.");
    } finally {
      setAddUserSubmitting(false);
    }
  }

  async function handleRequestDecision(requestId: string, decision: "APPROVE" | "REJECT") {
    setRequestBusyId(requestId);
    setRequestError(null);
    try {
      const res = await fetch(`/api/v1/people/access-requests/${requestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const payload = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(payload.error?.message || "Failed to process access request.");
      }
      setAccessRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? { ...r, status: decision === "APPROVE" ? "APPROVED" : "REJECTED" }
            : r,
        ),
      );
      router.refresh();
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : "Failed to process request.");
    } finally {
      setRequestBusyId(null);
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
              {formatRoleLabel(m.role)}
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
    ...(canUpdate
      ? [
          {
            key: "actions",
            header: "Actions",
            align: "right" as const,
            render: (m: MemberDoc) => (
              <button
                type="button"
                onClick={() => openEditMember(m)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-canvas)]"
              >
                <Edit3 className="h-3 w-3" />
                Edit Access
              </button>
            ),
          },
        ]
      : []),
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
              {formatRoleLabel(inv.role)}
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
        description="Manage TCU team memberships, RBAC roles, and workspace access permissions."
        actions={
          canInvite ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddUserError(null);
                  setAddUserOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--tcu-navy-hover)]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                Add User
              </button>
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <MailPlus className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                Invite by Email
              </button>
            </div>
          ) : null
        }
      />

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
          onClick={() => setActiveTab("orgchart")}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "orgchart"
              ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Network className="h-3.5 w-3.5" />
          Org Chart
        </button>
        {canInvite ? (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("requests")}
              className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === "requests"
                  ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Access Requests
              {pendingRequestCount > 0 ? (
                <span className="inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[var(--tcu-navy)] px-1 text-[10px] font-bold text-white">
                  {pendingRequestCount}
                </span>
              ) : null}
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
          </>
        ) : null}
      </div>

      {activeTab !== "requests" ? (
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
              {emp === "ALL"
                ? "All"
                : emp === "IN_HOUSE"
                  ? "In-House"
                  : emp === "INTERN"
                    ? "Intern"
                    : "Freelance"}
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
              {formatRoleLabel(r)}
            </option>
          ))}
        </select>
      </FilterBar>
      ) : null}

      {activeTab === "orgchart" ? (
        <OrgChartView members={filteredMembers} currentUid={currentUid} />
      ) : activeTab === "members" ? (
        <DataTable rows={filteredMembers} columns={memberColumns} rowKey={(m) => m.uid} />
      ) : activeTab === "requests" ? (
        <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
          {requestError ? (
            <div className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-medium text-rose-700">
              {requestError}
            </div>
          ) : null}
          {accessRequests.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[var(--text-muted)]">
              No access requests yet. Unapproved users who try to sign in are redirected to{" "}
              <span className="font-mono text-xs">/signup</span> to submit their details here.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {accessRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {req.displayName}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          req.status === "PENDING"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : req.status === "APPROVED"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--text-secondary)]">
                      <span>{req.email}</span>
                      {req.phone ? <span className="tabular-nums">{req.phone}</span> : null}
                      <span>{req.designation || formatRoleLabel(req.requestedRole)}</span>
                      <span className="text-[var(--text-muted)]">
                        {req.employmentType === "IN_HOUSE"
                          ? "In-House"
                          : req.employmentType === "INTERN"
                            ? "Intern"
                            : "Freelance"}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Requested <DateTimeDisplay value={req.createdAt} />
                    </div>
                  </div>
                  {req.status === "PENDING" ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={requestBusyId === req.id}
                        onClick={() => handleRequestDecision(req.id, "APPROVE")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--tcu-navy)] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={requestBusyId === req.id}
                        onClick={() => handleRequestDecision(req.id, "REJECT")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <DataTable
          rows={filteredInvitations}
          columns={inviteColumns}
          rowKey={(inv) => inv.id}
          emptyTitle="No invitations found"
          emptyDescription="Pre-assign roles for team members before they sign up at /signup."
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

      {/* Role Access Summary */}
      <section className="mt-6 rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--tcu-blue)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            TCU Role Access Levels
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRIMARY_TCU_ROLES.map((r) => (
            <div
              key={r}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {formatRoleLabel(r)}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                {ROLE_ACCESS_SUMMARIES[r]}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Invite Member Modal */}
      <ModalDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        description="Pre-assigns a role and brand access for 7 days. The teammate activates it when signing up or signing in."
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
              className="block text-xs font-medium text-[var(--text-secondary)]"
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
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Email Address
            </label>
            <input
              id="inviteEmail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@example.com"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inviteRole"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Role
              </label>
              <select
                id="inviteRole"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {PRIMARY_TCU_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {formatRoleLabel(r)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="employmentType"
                className="block text-xs font-medium text-[var(--text-secondary)]"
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
                <option value="INTERN">Intern</option>
                <option value="FREELANCE">Freelance / Contractor</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="specialty"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Specialty / Craft (optional)
            </label>
            <input
              id="specialty"
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g., Full Stack & Events, Brand Design"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="assignedBrands"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Assigned Brand IDs (optional, comma-separated)
            </label>
            <input
              id="assignedBrands"
              type="text"
              value={assignedBrandsText}
              onChange={(e) => setAssignedBrandsText(e.target.value)}
              placeholder="Leave blank for role default"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm focus:border-[var(--focus-ring)] focus:outline-none"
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

      {/* Edit Existing Member Access Modal */}
      <ModalDialog
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={editingMember ? `Edit Access · ${editingMember.displayName}` : "Edit Access"}
        description={editingMember?.email}
      >
        <form onSubmit={handleEditMemberSubmit} className="space-y-4">
          {editError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {editError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="editMemberRole"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Role
              </label>
              <select
                id="editMemberRole"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as Role)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {PRIMARY_TCU_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {formatRoleLabel(r)}
                  </option>
                ))}
                {!PRIMARY_TCU_ROLES.includes(editRole as (typeof PRIMARY_TCU_ROLES)[number]) ? (
                  <option value={editRole}>{formatRoleLabel(editRole)}</option>
                ) : null}
              </select>
            </div>

            <div>
              <label
                htmlFor="editMemberEmployment"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Engagement Type
              </label>
              <select
                id="editMemberEmployment"
                value={editEmployment}
                onChange={(e) => setEditEmployment(e.target.value as EmploymentType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                <option value="IN_HOUSE">In-House Team</option>
                <option value="INTERN">Intern</option>
                <option value="FREELANCE">Freelance / Contractor</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="editMemberSpecialty"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Specialty / Craft
            </label>
            <input
              id="editMemberSpecialty"
              type="text"
              value={editSpecialty}
              onChange={(e) => setEditSpecialty(e.target.value)}
              placeholder="e.g., UI/UX, Motion Design, Events"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="editMemberReportsTo"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Reports To (Org Chart)
            </label>
            <select
              id="editMemberReportsTo"
              value={editReportsToUid}
              onChange={(e) => setEditReportsToUid(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            >
              <option value="">None (Top Level)</option>
              {initialMembers
                .filter((m) => m.uid !== editingMember?.uid && m.isActive)
                .map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName} ({formatRoleLabel(m.role)})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="editMemberBrands"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Assigned Brand IDs (optional, comma-separated)
            </label>
            <input
              id="editMemberBrands"
              type="text"
              value={editBrandsText}
              onChange={(e) => setEditBrandsText(e.target.value)}
              placeholder="Leave blank for role default"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
          </div>

          {editingMember?.uid !== currentUid ? (
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)]"
              />
              Account active (uncheck to suspend access)
            </label>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editSubmitting}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
            >
              {editSubmitting ? "Saving..." : "Save Access"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={addUserOpen}
        title="Add User (Immediate Access)"
        description="Create a team account directly with a temporary password. Without Admin permission, nobody else can sign in."
        onClose={() => setAddUserOpen(false)}
      >
        <form onSubmit={handleAddUserSubmit} className="space-y-4">
          {addUserError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {addUserError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Jane Doe"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Email Address
              </label>
              <input
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="name@example.com"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)]">
              Temporary Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Share this with the user so they can log in and change it in My Profile.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Role
              </label>
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as Role)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {PRIMARY_TCU_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {formatRoleLabel(r)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Employment Type
              </label>
              <select
                value={newUserEmployment}
                onChange={(e) => setNewUserEmployment(e.target.value as EmploymentType)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              >
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === "IN_HOUSE" ? "In-House" : t === "INTERN" ? "Intern" : "Freelance"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Designation (optional)
              </label>
              <input
                type="text"
                value={newUserDesignation}
                onChange={(e) => setNewUserDesignation(e.target.value)}
                placeholder="e.g. Senior Graphic Designer"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Phone (optional)
              </label>
              <input
                type="tel"
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setAddUserOpen(false)}
              className="rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addUserSubmitting}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
            >
              {addUserSubmitting ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
