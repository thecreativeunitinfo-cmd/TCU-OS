import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

const ContentWorkspaceClient = nextDynamic(
  () => import("@/components/features/content/ContentWorkspaceClient").then((m) => m.ContentWorkspaceClient),
  { loading: () => <WorkspaceListSkeleton kpis={4} /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { BrandDoc, ContentItemDoc, MemberDoc } from "@/types/domain";

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "content", "read");
  const canCreate = canAccessRecord(ctx.member, "content", "create");
  const sp = await searchParams;
  const openNewByDefault = sp.new === "1";
  const defaultBrandId = typeof sp.brandId === "string" ? sp.brandId : "";

  let items: ContentItemDoc[] = [];
  let brands: BrandDoc[] = [];
  let members: MemberDoc[] = [ctx.member];

  try {
    const [contentSnap, brandSnap, memberSnap] = await Promise.all([
      orgCollection("contentItems", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("brandCode", "asc").get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get()
        : Promise.resolve(null),
    ]);

    items = contentSnap.docs
      .map((d) => d.data() as ContentItemDoc)
      .filter((c) => !c.archivedAt)
      .sort((a, b) => {
        const da = a.targetPublishDate || a.plannedDate || "9999-12-31";
        const db = b.targetPublishDate || b.plannedDate || "9999-12-31";
        return da.localeCompare(db) || b.createdAt.localeCompare(a.createdAt);
      });

    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      items = items.filter((i) => allowed.has(i.brandId));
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
    <ContentWorkspaceClient
      initialItems={items}
      brands={brands}
      members={members}
      currentUid={ctx.uid}
      canCreate={canCreate}
      defaultBrandId={defaultBrandId}
      openNewByDefault={openNewByDefault}
    />
  );
}
