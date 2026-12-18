import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import type { ApprovalDoc, ApprovalFeedbackDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ approvalId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { approvalId } = await context.params;
    const snap = await orgSubDoc("approvals", approvalId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Approval record not found.");
    }

    const approval = snap.data() as ApprovalDoc;
    assertPermission(ctx.member, "approvals", "read", approval.brandId);

    // Fetch feedback across all revisions of this content item so history is never lost
    const fbSnap = await orgCollection("approvalFeedback", ctx.orgId)
      .where("contentId", "==", approval.contentId)
      .get();

    const feedback = fbSnap.docs
      .map((d) => d.data() as ApprovalFeedbackDoc)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    return ok({ approval, feedback });
  } catch (err) {
    return handleApiError(err);
  }
}
