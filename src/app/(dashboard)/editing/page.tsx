import nextDynamic from "next/dynamic";
import { KanbanBoardSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

const EditingQueueClient = nextDynamic(
  () => import("@/components/features/editing/EditingQueueClient").then((m) => m.EditingQueueClient),
  { loading: () => <KanbanBoardSkeleton columns={6} /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type {
  ApprovalDoc,
  BrandDoc,
  ContentItemDoc,
  MemberDoc,
  ProductionTaskDoc,
} from "@/types/domain";

export default async function EditingPage() {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "content", "read");
  const canSubmitApproval = canAccessRecord(ctx.member, "approvals", "create");

  let contents: ContentItemDoc[] = [];
  let approvals: ApprovalDoc[] = [];
  let tasks: ProductionTaskDoc[] = [];
  let brands: BrandDoc[] = [];
  let members: MemberDoc[] = [ctx.member];

  try {
    const [contentSnap, approvalSnap, taskSnap, brandSnap, memberSnap] = await Promise.all([
      orgCollection("contentItems", ctx.orgId).get(),
      orgCollection("approvals", ctx.orgId).get(),
      orgCollection("productionTasks", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("brandCode", "asc").get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get()
        : Promise.resolve(null),
    ]);

    contents = contentSnap.docs
      .map((d) => d.data() as ContentItemDoc)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    approvals = approvalSnap.docs
      .map((d) => d.data() as ApprovalDoc)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    tasks = taskSnap.docs.map((d) => d.data() as ProductionTaskDoc);
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      contents = contents.filter((c) => allowed.has(c.brandId));
      approvals = approvals.filter((a) => allowed.has(a.brandId));
      tasks = tasks.filter(
        (t) => t.assigneeId === ctx.uid || (t.brandId ? allowed.has(t.brandId) : false),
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
    <EditingQueueClient
      currentUid={ctx.uid}
      contents={contents}
      approvals={approvals}
      tasks={tasks}
      brands={brands}
      members={members}
      canSubmitApproval={canSubmitApproval}
    />
  );
}
