import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

const ShootsCalendarClient = nextDynamic(
  () => import("@/components/features/shoots/ShootsCalendarClient").then((m) => m.ShootsCalendarClient),
  { loading: () => <WorkspaceListSkeleton kpis={0} /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { BrandDoc, MemberDoc, ShootDoc } from "@/types/domain";

export default async function ShootsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "shoots", "read");
  const canCreate = canAccessRecord(ctx.member, "shoots", "create");
  const sp = await searchParams;
  const openNewByDefault = sp.new === "1";

  let shoots: ShootDoc[] = [];
  let brands: BrandDoc[] = [];
  let members: MemberDoc[] = [ctx.member];

  try {
    const [shootSnap, brandSnap, memberSnap] = await Promise.all([
      orgCollection("shoots", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("brandCode", "asc").get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get()
        : Promise.resolve(null),
    ]);

    shoots = shootSnap.docs
      .map((d) => d.data() as ShootDoc)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      shoots = shoots.filter(
        (s) => allowed.has(s.brandId) || s.crew.some((c) => c.uid === ctx.uid),
      );
      brands = brands.filter((b) => allowed.has(b.id));
    }

    if (memberSnap && !memberSnap.empty) {
      members = memberSnap.docs.map((d) => d.data() as MemberDoc).filter((m) => m.isActive);
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <ShootsCalendarClient
      initialShoots={shoots}
      brands={brands}
      members={members}
      canCreate={canCreate}
      openNewByDefault={openNewByDefault}
    />
  );
}
