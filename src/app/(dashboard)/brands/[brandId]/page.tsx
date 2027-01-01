import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { DetailPageSkeleton } from "@/components/ui/PageSkeletons";
import { getTodayIsoDate } from "@/lib/dates/ist";

const BrandDetailClient = nextDynamic(
  () => import("@/features/brands/components/BrandDetailClient").then((m) => m.BrandDetailClient),
  { loading: () => <DetailPageSkeleton /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import { calculateDeliverableProgress } from "@/features/brands/services/deliverables";
import type {
  AuditEventDoc,
  BrandContactDoc,
  BrandDoc,
  BrandPackageDoc,
  ContentItemDoc,
  DeliverablePlanDoc,
  PublicationDoc,
} from "@/types/domain";

export default async function BrandDetailPage({
  params,
}: {
  params: Promise<{ brandId: string }>;
}) {
  const ctx = await requireSession();
  const { brandId } = await params;
  assertPermission(ctx.member, "brands", "read", brandId);

  const brandSnap = await orgSubDoc("brands", brandId, ctx.orgId).get();
  if (!brandSnap.exists) {
    notFound();
  }
  const brand = brandSnap.data() as BrandDoc;

  const [contentSnap, contactsSnap, pkgSnap, plansSnap, pubsSnap, auditSnap] = await Promise.all([
    orgCollection("contentItems", ctx.orgId).where("brandId", "==", brandId).limit(100).get(),
    orgCollection("brandContacts", ctx.orgId).where("brandId", "==", brandId).limit(50).get(),
    orgCollection("brandPackages", ctx.orgId).where("brandId", "==", brandId).limit(50).get(),
    orgCollection("deliverablePlans", ctx.orgId).where("brandId", "==", brandId).limit(30).get(),
    orgCollection("publications", ctx.orgId).where("brandId", "==", brandId).limit(100).get(),
    canAccessRecord(ctx.member, "auditEvents", "read")
      ? orgCollection("auditEvents", ctx.orgId)
          .where("entityId", "==", brandId)
          .limit(30)
          .get()
      : Promise.resolve(null),
  ]);

  const contentItems = contentSnap.docs
    .map((d) => d.data() as ContentItemDoc)
    .filter((c) => !c.archivedAt);
  const contacts = contactsSnap.docs
    .map((d) => d.data() as BrandContactDoc)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  const packages = pkgSnap.docs
    .map((d) => d.data() as BrandPackageDoc)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const plans = plansSnap.docs
    .map((d) => d.data() as DeliverablePlanDoc)
    .sort((a, b) => b.periodStart.localeCompare(a.periodStart));
  const publications = pubsSnap.docs.map((d) => d.data() as PublicationDoc);
  const auditEvents = auditSnap
    ? auditSnap.docs
        .map((d) => d.data() as AuditEventDoc)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  const activePlan = plans.find((p) => p.status === "ACTIVE") ?? plans[0] ?? null;
  const activeProgress = activePlan
    ? calculateDeliverableProgress({
        plan: activePlan,
        contentItems,
        publications,
        referenceDateIso: getTodayIsoDate(),
      })
    : null;

  return (
    <BrandDetailClient
      brand={brand}
      contentItems={contentItems}
      contacts={contacts}
      packages={packages}
      plans={plans}
      activeProgress={activeProgress}
      auditEvents={auditEvents}
      canEdit={canAccessRecord(ctx.member, "brands", "update", brandId)}
      canArchive={canAccessRecord(ctx.member, "brands", "delete", brandId)}
      canCreateContent={canAccessRecord(ctx.member, "content", "create", brandId)}
      canManagePlans={canAccessRecord(ctx.member, "deliverablePlans", "create", brandId)}
    />
  );
}
