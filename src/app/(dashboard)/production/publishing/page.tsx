import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { BrandDoc, ContentItemDoc, PublicationDoc } from "@/types/domain";

const PublishingWorkspaceClient = nextDynamic(
  () =>
    import("@/features/publishing/components/PublishingWorkspaceClient").then(
      (m) => m.PublishingWorkspaceClient,
    ),
  { loading: () => <WorkspaceListSkeleton kpis={4} /> },
);

export default async function PublishingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "publishing", "read");
  const canCreate = canAccessRecord(ctx.member, "publishing", "create");
  const canUpdate = canAccessRecord(ctx.member, "publishing", "update");
  const sp = await searchParams;
  const openNewByDefault = sp.new === "1";

  let publications: PublicationDoc[] = [];
  let brands: BrandDoc[] = [];
  let contents: ContentItemDoc[] = [];

  try {
    const [pubSnap, brandSnap, contentSnap] = await Promise.all([
      orgCollection("publications", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      orgCollection("contentItems", ctx.orgId).get(),
    ]);

    publications = pubSnap.docs
      .map((d) => d.data() as PublicationDoc)
      .sort((a, b) => {
        const da = a.publishedAt ?? a.scheduledAt ?? a.createdAt;
        const db = b.publishedAt ?? b.scheduledAt ?? b.createdAt;
        return db.localeCompare(da);
      });
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    contents = contentSnap.docs.map((d) => d.data() as ContentItemDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      publications = publications.filter((p) => allowed.has(p.brandId));
      brands = brands.filter((b) => allowed.has(b.id));
      contents = contents.filter((c) => allowed.has(c.brandId));
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <PublishingWorkspaceClient
      initialPublications={publications}
      brands={brands}
      contents={contents}
      canCreate={canCreate}
      canUpdate={canUpdate}
      openNewByDefault={openNewByDefault}
    />
  );
}
