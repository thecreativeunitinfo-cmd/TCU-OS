import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { getAdminDb, getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import { findActiveShareLink } from "@/features/approvals/services/client-share-links";
import {
  type ApprovalDoc,
  type ApprovalFeedbackDoc,
  type ContentItemDoc,
} from "@/types/domain";

const clientDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REVISION_REQUIRED"]),
  feedback: z.string().trim().max(2000).optional(),
  clientName: z.string().trim().min(1).max(120).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const orgId = getOrgId();
    const link = await findActiveShareLink({ orgId, rawToken: token });
    if (!link) {
      throw new AppError(404, "NOT_FOUND", "This review link is invalid, expired, or revoked.");
    }

    const [approvalSnap, contentSnap, feedbackSnap] = await Promise.all([
      orgSubDoc("approvals", link.approvalId, orgId).get(),
      orgSubDoc("contentItems", link.contentId, orgId).get(),
      orgCollection("approvalFeedback", orgId)
        .where("contentId", "==", link.contentId)
        .get(),
    ]);

    if (!approvalSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Approval record not found.");
    }

    const approval = approvalSnap.data() as ApprovalDoc;
    const content = contentSnap.exists ? (contentSnap.data() as ContentItemDoc) : null;
    const feedback = feedbackSnap.docs
      .map((d) => d.data() as ApprovalFeedbackDoc)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((f) => ({
        id: f.id,
        authorName: f.authorName,
        comment: f.body,
        revisionNumber: approval.revisionNumber,
        createdAt: f.createdAt,
      }));

    return ok({
      brandName: approval.brandName,
      contentTitle: approval.contentTitle,
      contentType: content?.contentType ?? "OTHER",
      captionDraft: content?.caption ?? null,
      reviewType: approval.reviewType,
      status: approval.status,
      revisionNumber: approval.revisionNumber,
      finalUrl: approval.finalUrl ?? null,
      expiresAt: link.expiresAt,
      canRespond: approval.status === "PENDING" && approval.reviewType === "CLIENT",
      feedback,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const input = clientDecisionSchema.parse(await req.json());
    if (input.decision === "REVISION_REQUIRED" && !input.feedback) {
      throw new AppError(
        422,
        "VALIDATION_ERROR",
        "Please include feedback notes when requesting a revision.",
      );
    }

    const orgId = getOrgId();
    const link = await findActiveShareLink({ orgId, rawToken: token });
    if (!link) {
      throw new AppError(404, "NOT_FOUND", "This review link is invalid, expired, or revoked.");
    }
    if (link.reviewType !== "CLIENT") {
      throw new AppError(403, "FORBIDDEN", "This review link is read-only.");
    }

    const approvalRef = orgSubDoc("approvals", link.approvalId, orgId);
    const contentRef = orgSubDoc("contentItems", link.contentId, orgId);
    const nowIso = new Date().toISOString();
    const actorLabel = input.clientName || `${link.brandName} Client`;

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(approvalRef);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Approval not found.");
      }

      const existing = snap.data() as ApprovalDoc;
      if (existing.status !== "PENDING") {
        throw new AppError(409, "CONFLICT", "This approval has already been decided.");
      }

      const nextApproval: ApprovalDoc = {
        ...existing,
        status: input.decision,
        decidedAt: nowIso,
        reviewerName: actorLabel,
        updatedAt: nowIso,
      };
      tx.set(approvalRef, nextApproval);

      if (input.feedback) {
        const fbRef = orgCollection("approvalFeedback", orgId).doc();
        const fbDoc: ApprovalFeedbackDoc = {
          id: fbRef.id,
          organizationId: orgId,
          approvalId: existing.id,
          contentId: existing.contentId,
          authorId: "external-client",
          authorName: actorLabel,
          decision: input.decision,
          body: input.feedback,
          createdAt: nowIso,
        };
        tx.set(fbRef, fbDoc);
      }

      const contentSnap = await tx.get(contentRef);
      if (contentSnap.exists) {
        const nextWorkflowStatus =
          input.decision === "APPROVED" ? "APPROVED" : "IN_PRODUCTION";
        tx.update(contentRef, {
          workflowStatus: nextWorkflowStatus,
          latestApprovalStatus: input.decision,
          updatedAt: nowIso,
        });
      }

      await recordAuditEvent({
        actorUserId: "external-client",
        entityType: "approval",
        entityId: existing.id,
        action: "CLIENT_PORTAL_DECISION",
        after: {
          decision: input.decision,
          clientName: actorLabel,
          brandId: existing.brandId,
        },
        orgId,
        transaction: tx,
      });

      return nextApproval;
    });

    return ok({ status: updated.status, decidedAt: updated.decidedAt });
  } catch (err) {
    return handleApiError(err);
  }
}
