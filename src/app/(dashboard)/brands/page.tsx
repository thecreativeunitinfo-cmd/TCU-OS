import { DataTable, type ColumnDef } from "@/components/data-table/DataTable";
import { CurrencyDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import type { BrandDoc } from "@/types/domain";

export default async function BrandsPage() {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "brands", "read");

  let brands: BrandDoc[] = [];
  try {
    const snap = await orgCollection("brands", ctx.orgId).orderBy("brandCode", "asc").get();
    brands = snap.docs.map((d) => d.data() as BrandDoc);
    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      brands = brands.filter((b) => allowed.has(b.id));
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  const columns: ColumnDef<BrandDoc>[] = [
    {
      key: "brandCode",
      header: "Brand ID",
      render: (b) => <span className="font-mono text-xs font-semibold">{b.brandCode}</span>,
    },
    {
      key: "name",
      header: "Brand Name",
      render: (b) => <span className="font-medium text-[var(--text-primary)]">{b.name}</span>,
    },
    {
      key: "packageName",
      header: "Package",
      render: (b) => <span className="text-[var(--text-secondary)]">{b.packageName ?? "—"}</span>,
    },
    {
      key: "monthlyFeePaise",
      header: "Monthly Fee",
      align: "right",
      render: (b) => <CurrencyDisplay amountPaise={b.monthlyFeePaise} currency={b.currency} />,
    },
    {
      key: "status",
      header: "Status",
      render: (b) => <StatusBadge status={b.status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Brand Directory"
        description="Placeholder brands BR01–BR10 seeded for The Creative Unit. Full CRUD & brand overview tabs arrive in Phase 2."
      />
      <DataTable
        rows={brands}
        columns={columns}
        rowKey={(b) => b.id}
        emptyTitle="No brands visible"
        emptyDescription="Run the seed script (npm run seed) or contact an Admin for brand assignment."
      />
    </div>
  );
}
