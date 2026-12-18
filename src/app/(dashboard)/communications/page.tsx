import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { BrandContactDoc, BrandDoc, CommunicationDoc } from "@/types/domain";

const CommunicationsWorkspaceClient = nextDynamic(
  () =>
    import("@/components/features/communications/CommunicationsWorkspaceClient").then(
      (m) => m.CommunicationsWorkspaceClient,
    ),
  { loading: () => <WorkspaceListSkeleton kpis={4} /> },
);

export default async function CommunicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "communications", "read");
  const canCreate = canAccessRecord(ctx.member, "communications", "create");
  const canUpdate = canAccessRecord(ctx.member, "communications", "update");
  const sp = await searchParams;
  const openNewByDefault = sp.new === "1";

  let logs: CommunicationDoc[] = [];
  let brands: BrandDoc[] = [];
  let contacts: BrandContactDoc[] = [];

  try {
    const [commSnap, brandSnap, contactSnap] = await Promise.all([
      orgCollection("communications", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      orgCollection("brandContacts", ctx.orgId).get(),
    ]);

    logs = commSnap.docs
      .map((d) => d.data() as CommunicationDoc)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    contacts = contactSnap.docs.map((d) => d.data() as BrandContactDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      logs = logs.filter((l) => allowed.has(l.brandId));
      brands = brands.filter((b) => allowed.has(b.id));
      contacts = contacts.filter((c) => allowed.has(c.brandId));
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <CommunicationsWorkspaceClient
      initialLogs={logs}
      brands={brands}
      contacts={contacts}
      canCreate={canCreate}
      canUpdate={canUpdate}
      openNewByDefault={openNewByDefault}
    />
  );
}
