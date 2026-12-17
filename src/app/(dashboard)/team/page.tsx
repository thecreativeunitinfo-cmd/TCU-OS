import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import type { MemberDoc } from "@/types/domain";

export default async function TeamPage() {
  const ctx = await requireSession();
  const canListAll = canAccessRecord(ctx.member, "users", "read");

  let members: MemberDoc[] = [ctx.member];
  if (canListAll) {
    try {
      const snap = await orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get();
      if (!snap.empty) {
        members = snap.docs.map((d) => d.data() as MemberDoc);
      }
    } catch (err) {
      if (!isAuthTemporarilyDisabled()) {
        throw err;
      }
    }
  }

  const columns: ColumnDef<MemberDoc>[] = [
    {
      key: "displayName",
      header: "Name",
      render: (m) => <span className="font-medium text-[var(--text-primary)]">{m.displayName}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (m) => <span className="text-[var(--text-secondary)]">{m.email}</span>,
    },
    {
      key: "role",
      header: "Role",
      render: (m) => <span className="text-xs font-medium">{m.role.replaceAll("_", " ")}</span>,
    },
    {
      key: "assignedBrandIds",
      header: "Assigned Brands",
      render: (m) =>
        m.assignedBrandIds.length > 0 ? (
          <span className="font-mono text-xs">{m.assignedBrandIds.join(", ")}</span>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">All / Policy</span>
        ),
    },
    {
      key: "isActive",
      header: "Status",
      render: (m) => <StatusBadge status={m.isActive ? "ACTIVE" : "ARCHIVED"} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Team & Access"
        description="Internal TCU team memberships, RBAC roles, and assigned brands."
      />
      <DataTable rows={members} columns={columns} rowKey={(m) => m.uid} />
    </div>
  );
}
