import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { DetailPageSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { PublicationDoc, PublicationMetricDoc } from "@/types/domain";

const PublicationDetailClient = nextDynamic(
  () =>
    import("@/features/publishing/components/PublicationDetailClient").then(
      (m) => m.PublicationDetailClient,
    ),
  { loading: () => <DetailPageSkeleton /> },
);

export default async function PublicationDetailPage({
  params,
}: {
  params: Promise<{ publicationId: string }>;
}) {
  const ctx = await requireSession();
  const { publicationId } = await params;

  let publication: PublicationDoc | null = null;
  let metrics: PublicationMetricDoc[] = [];

  try {
    const snap = await orgSubDoc("publications", publicationId, ctx.orgId).get();
    if (!snap.exists) {
      notFound();
    }
    publication = snap.data() as PublicationDoc;
    assertPermission(ctx.member, "publishing", "read", publication.brandId);

    const metricsSnap = await orgCollection("publicationMetrics", ctx.orgId)
      .where("publicationId", "==", publicationId)
      .get();
    metrics = metricsSnap.docs
      .map((d) => d.data() as PublicationMetricDoc)
      .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
    notFound();
  }

  return (
    <PublicationDetailClient
      publication={publication}
      metrics={metrics}
      canUpdate={canAccessRecord(ctx.member, "publishing", "update", publication.brandId)}
    />
  );
}
