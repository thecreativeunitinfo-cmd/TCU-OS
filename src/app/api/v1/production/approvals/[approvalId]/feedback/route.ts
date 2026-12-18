import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { createApprovalFeedbackSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import type { ApprovalDoc, ApprovalFeedbackDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ approvalId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { approvalId } = await context.params;
    const input = createApprovalFeedbackSchema.parse(await req.json());

    const approvalSnap = await orgSubDoc("approvals", approvalId, ctx.orgId).get();
    if (!approvalSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Approval record not found.");
    }

    const approval = approvalSnap.data() as ApprovalDoc;
    assertPermission(ctx.member, "approvals", "read", approval.brandId);

    const fbRef = orgCollection("approvalFeedback", ctx.orgId).doc();
    const feedback: ApprovalFeedbackDoc = {
      id: fbRef.id,
      organizationId: ctx.orgId,
      approvalId,
      contentId: approval.contentId,
      authorId: ctx.uid,
      authorName: ctx.member.displayName,
      body: input.body,
      createdAt: new Date().toISOString(),
    };

    await fbRef.set(feedback);
    return ok(feedback, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
