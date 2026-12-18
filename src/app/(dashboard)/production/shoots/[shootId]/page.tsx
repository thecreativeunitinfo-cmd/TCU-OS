import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { DetailPageSkeleton } from "@/components/ui/PageSkeletons";
import { requireSession } from "@/server/auth/session";

const ShootDetailClient = nextDynamic(
  () => import("@/features/shoots/components/ShootDetailClient").then((m) => m.ShootDetailClient),
  { loading: () => <DetailPageSkeleton /> },
);
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { ContentItemDoc, ShootDoc } from "@/types/domain";

export default async function ShootDetailPage({
  params,
}: {
  params: Promise<{ shootId: string }>;
}) {
  const ctx = await requireSession();
  const { shootId } = await params;

  const snap = await orgSubDoc("shoots", shootId, ctx.orgId).get();
  if (!snap.exists) {
    notFound();
  }

  const shoot = snap.data() as ShootDoc;
  assertPermission(ctx.member, "shoots", "read", shoot.brandId);

  let linkedContent: ContentItemDoc[] = [];
  if (shoot.contentIds.length > 0) {
    const contentSnap = await orgCollection("contentItems", ctx.orgId)
      .where("brandId", "==", shoot.brandId)
      .get();
    const wanted = new Set(shoot.contentIds);
    linkedContent = contentSnap.docs
      .map((d) => d.data() as ContentItemDoc)
      .filter((c) => wanted.has(c.id));
  }

  return (
    <ShootDetailClient
      shoot={shoot}
      linkedContent={linkedContent}
      canEdit={canAccessRecord(ctx.member, "shoots", "update", shoot.brandId)}
    />
  );
}
