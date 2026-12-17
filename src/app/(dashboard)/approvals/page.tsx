import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

const ApprovalsQueueClient = nextDynamic(
  () => import("@/components/features/approvals/ApprovalsQueueClient").then((m) => m.ApprovalsQueueClient),
  { loading: () => <WorkspaceListSkeleton kpis={4} /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { ApprovalDoc, BrandDoc, ContentItemDoc, MemberDoc } from "@/types/domain";

export default async function ApprovalsPage() {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "approvals", "read");
  const canCreate = canAccessRecord(ctx.member, "approvals", "create");

  let approvals: ApprovalDoc[] = [];
  let brands: BrandDoc[] = [];
  let contents: ContentItemDoc[] = [];
  let members: MemberDoc[] = [ctx.member];

  try {
    const [approvalSnap, brandSnap, contentSnap, memberSnap] = await Promise.all([
      orgCollection("approvals", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("brandCode", "asc").get(),
      orgCollection("contentItems", ctx.orgId).get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get()
        : Promise.resolve(null),
    ]);

    approvals = approvalSnap.docs
      .map((d) => d.data() as ApprovalDoc)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    contents = contentSnap.docs.map((d) => d.data() as ContentItemDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      approvals = approvals.filter((a) => allowed.has(a.brandId));
      brands = brands.filter((b) => allowed.has(b.id));
      contents = contents.filter((c) => allowed.has(c.brandId));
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
    <ApprovalsQueueClient
      initialApprovals={approvals}
      brands={brands}
      contents={contents}
      members={members}
      canCreate={canCreate}
    />
  );
}
