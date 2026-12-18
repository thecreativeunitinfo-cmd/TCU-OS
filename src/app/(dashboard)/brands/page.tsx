import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { BrandDoc } from "@/types/domain";

const BrandDirectoryClient = nextDynamic(
  () => import("@/features/brands/components/BrandDirectoryClient").then((m) => m.BrandDirectoryClient),
  { loading: () => <WorkspaceListSkeleton kpis={0} /> },
);

export default async function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "brands", "read");
  const canCreate = canAccessRecord(ctx.member, "brands", "create");
  const canEdit = canAccessRecord(ctx.member, "brands", "update");
  const canArchive = canAccessRecord(ctx.member, "brands", "delete");
  const sp = await searchParams;
  const openNewByDefault = sp.new === "1";

  let brands: BrandDoc[] = [];
  try {
    const snap = await orgCollection("brands", ctx.orgId).orderBy("name", "asc").get();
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

  return (
    <BrandDirectoryClient
      initialBrands={brands}
      canCreate={canCreate}
      canEdit={canEdit}
      canArchive={canArchive}
      openNewByDefault={openNewByDefault}
    />
  );
}
