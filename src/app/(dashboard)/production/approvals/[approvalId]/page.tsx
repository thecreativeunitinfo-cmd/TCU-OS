import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { DetailPageSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

const ApprovalDetailClient = nextDynamic(
  () => import("@/features/approvals/components/ApprovalDetailClient").then((m) => m.ApprovalDetailClient),
  { loading: () => <DetailPageSkeleton /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { ApprovalDoc, ApprovalFeedbackDoc } from "@/types/domain";

export default async function ApprovalDetailPage({
  params,
}: {
  params: Promise<{ approvalId: string }>;
}) {
  const ctx = await requireSession();
  const { approvalId } = await params;

  let approval: ApprovalDoc | null = null;
  let feedbackHistory: ApprovalFeedbackDoc[] = [];

  try {
    const snap = await orgSubDoc("approvals", approvalId, ctx.orgId).get();
    if (!snap.exists) {
      notFound();
    }
    approval = snap.data() as ApprovalDoc;
    assertPermission(ctx.member, "approvals", "read", approval.brandId);

    const fbSnap = await orgCollection("approvalFeedback", ctx.orgId)
      .where("contentId", "==", approval.contentId)
      .get();
    feedbackHistory = fbSnap.docs
      .map((d) => d.data() as ApprovalFeedbackDoc)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
    notFound();
  }

  const canApprove = canAccessRecord(ctx.member, "approvals", "approve", approval.brandId);

  return (
    <ApprovalDetailClient
      approval={approval}
      feedbackHistory={feedbackHistory}
      canApprove={canApprove}
    />
  );
}
