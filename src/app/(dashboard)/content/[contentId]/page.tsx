import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { DetailPageSkeleton } from "@/components/ui/PageSkeletons";
import { requireSession } from "@/server/auth/session";

const ContentDetailClient = nextDynamic(
  () => import("@/components/features/content/ContentDetailClient").then((m) => m.ContentDetailClient),
  { loading: () => <DetailPageSkeleton /> },
);
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { ContentItemDoc, MemberDoc, PublicationDoc } from "@/types/domain";

export default async function ContentDetailPage({
  params,
}: {
  params: Promise<{ contentId: string }>;
}) {
  const ctx = await requireSession();
  const { contentId } = await params;

  const snap = await orgSubDoc("contentItems", contentId, ctx.orgId).get();
  if (!snap.exists) {
    notFound();
  }

  const item = snap.data() as ContentItemDoc;
  assertPermission(ctx.member, "content", "read", item.brandId);

  const [pubsSnap, membersSnap] = await Promise.all([
    orgCollection("publications", ctx.orgId).where("contentId", "==", contentId).get(),
    canAccessRecord(ctx.member, "users", "read")
      ? orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get()
      : Promise.resolve(null),
  ]);

  const publications = pubsSnap.docs.map((d) => d.data() as PublicationDoc);
  const members =
    membersSnap && !membersSnap.empty
      ? membersSnap.docs.map((d) => d.data() as MemberDoc).filter((m) => m.isActive)
      : [ctx.member];

  return (
    <ContentDetailClient
      item={item}
      publications={publications}
      members={members}
      canEdit={canAccessRecord(ctx.member, "content", "update", item.brandId)}
      canArchive={canAccessRecord(ctx.member, "content", "delete", item.brandId)}
      canSetDeliveryException={canAccessRecord(
        ctx.member,
        "deliverablePlans",
        "update",
        item.brandId,
      )}
    />
  );
}
