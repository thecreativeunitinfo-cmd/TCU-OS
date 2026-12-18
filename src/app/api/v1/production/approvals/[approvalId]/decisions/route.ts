import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { approvalDecisionSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import {
  resolveContentStatusAfterApproval,
  validateApprovalDecision,
} from "@/features/approvals/services/approval-rules";
import { recordAuditEvent } from "@/server/services/audit";
import { emitNotificationsSafe } from "@/features/notifications/services/notification-writer";
import type { ApprovalDoc, ApprovalFeedbackDoc, ContentItemDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ approvalId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { approvalId } = await context.params;
    const input = approvalDecisionSchema.parse(await req.json());

    const approvalRef = orgSubDoc("approvals", approvalId, ctx.orgId);

    const result = await getAdminDb().runTransaction(async (tx) => {
      const approvalSnap = await tx.get(approvalRef);
      if (!approvalSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Approval record not found.");
      }

      const existing = approvalSnap.data() as ApprovalDoc;
      assertPermission(ctx.member, "approvals", "approve", existing.brandId);

      validateApprovalDecision({
        currentStatus: existing.status,
        decision: input.decision,
        feedback: input.feedback,
      });

      const contentRef = orgSubDoc("contentItems", existing.contentId, ctx.orgId);
      const contentSnap = await tx.get(contentRef);
      if (!contentSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Linked content item not found.");
      }
      const content = contentSnap.data() as ContentItemDoc;

      const nowIso = new Date().toISOString();
      const decision = input.decision as Exclude<ApprovalDoc["status"], "PENDING">;

      const nextApproval: ApprovalDoc = {
        ...existing,
        status: decision,
        decidedById: ctx.uid,
        decidedAt: nowIso,
        ...(input.finalFileId ? { finalFileId: input.finalFileId } : {}),
        ...(input.finalUrl ? { finalUrl: input.finalUrl } : {}),
        updatedAt: nowIso,
      };

      tx.set(approvalRef, nextApproval);

      let feedbackDoc: ApprovalFeedbackDoc | null = null;
      if (input.feedback?.trim()) {
        const fbRef = orgCollection("approvalFeedback", ctx.orgId).doc();
        feedbackDoc = {
          id: fbRef.id,
          organizationId: ctx.orgId,
          approvalId,
          contentId: existing.contentId,
          authorId: ctx.uid,
          authorName: ctx.member.displayName,
          decision,
          body: input.feedback.trim(),
          createdAt: nowIso,
        };
        tx.set(fbRef, feedbackDoc);
      }

      const nextContentStatus = resolveContentStatusAfterApproval({
        currentContentStatus: content.workflowStatus,
        reviewType: existing.reviewType,
        decision,
      });

      tx.update(contentRef, {
        latestApprovalStatus: decision,
        workflowStatus: nextContentStatus,
        updatedAt: nowIso,
      });

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "approval",
        entityId: approvalId,
        action: `APPROVAL_${decision}`,
        before: { status: existing.status, contentStatus: content.workflowStatus },
        after: {
          status: decision,
          contentStatus: nextContentStatus,
          reviewType: existing.reviewType,
          revisionNumber: existing.revisionNumber,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return { approval: nextApproval, feedback: feedbackDoc };
    });

    if (result.approval.submittedById && result.approval.submittedById !== ctx.uid) {
      const label =
        result.approval.status === "APPROVED"
          ? "Approved"
          : result.approval.status === "REVISION_REQUIRED"
            ? "Revision Required"
            : "Rejected";
      await emitNotificationsSafe(
        [
          {
            userId: result.approval.submittedById,
            type: "APPROVAL_DECISION",
            title: `${label}: ${result.approval.contentTitle}`,
            message: `${result.approval.brandName} · ${result.approval.reviewType} Rev ${result.approval.revisionNumber} marked ${label.toLowerCase()}.`,
            entityType: "approval",
            entityId: result.approval.id,
            brandId: result.approval.brandId,
            brandName: result.approval.brandName,
            linkHref: "/production/approvals",
            dedupeKey: `approval_dec_${result.approval.id}_${result.approval.status}_${result.approval.submittedById}`,
          },
        ],
        ctx.orgId,
      );
    }

    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
