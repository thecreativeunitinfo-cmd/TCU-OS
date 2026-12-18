import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { submitApprovalSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { emitNotificationsSafe } from "@/features/notifications/services/notification-writer";
import {
  CURRENT_SCHEMA_VERSION,
  type ApprovalDoc,
  type ContentItemDoc,
  type MemberDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "approvals", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const status = sp.get("status");
    const reviewType = sp.get("reviewType");
    const reviewerId = sp.get("reviewerId");

    let query = orgCollection("approvals", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "approvals", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let approvals = snap.docs.map((d) => d.data() as ApprovalDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      approvals = approvals.filter((a) => allowed.has(a.brandId));
    }

    approvals = approvals.filter((a) => {
      if (status && a.status !== status) return false;
      if (reviewType && a.reviewType !== reviewType) return false;
      if (reviewerId && a.reviewerId !== reviewerId) return false;
      return true;
    });

    approvals.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return okList(approvals);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = submitApprovalSchema.parse(await req.json());
    assertPermission(ctx.member, "approvals", "create", input.brandId);

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);

    if (!input.draftFileId && !input.draftUrl) {
      throw new AppError(
        422,
        "VALIDATION_ERROR",
        "Submitting for review requires either a draftFileId (R2) or a draftUrl.",
      );
    }

    let reviewerName: string | undefined;
    if (input.reviewerId) {
      const revSnap = await orgSubDoc("members", input.reviewerId, ctx.orgId).get();
      if (!revSnap.exists) {
        throw new AppError(422, "VALIDATION_ERROR", "Selected reviewer is not an org member.");
      }
      reviewerName = (revSnap.data() as MemberDoc).displayName;
    }

    const approvalRef = orgCollection("approvals", ctx.orgId).doc();
    const contentRef = orgSubDoc("contentItems", input.contentId, ctx.orgId);

    const created = await getAdminDb().runTransaction(async (tx) => {
      const contentSnap = await tx.get(contentRef);
      if (!contentSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Content item not found.");
      }

      const content = contentSnap.data() as ContentItemDoc;
      if (content.brandId !== brand.id) {
        throw new AppError(422, "VALIDATION_ERROR", "Content item does not belong to specified brand.");
      }

      const priorQuery = orgCollection("approvals", ctx.orgId)
        .where("contentId", "==", input.contentId)
        .where("reviewType", "==", input.reviewType);
      const priorSnap = await tx.get(priorQuery);
      const prior = priorSnap.docs.map((d) => d.data() as ApprovalDoc);

      if (prior.some((a) => a.status === "PENDING")) {
        throw new AppError(
          409,
          "CONFLICT",
          `A PENDING ${input.reviewType} approval already exists for this content item.`,
        );
      }

      const revisionNumber = prior.length + 1;
      const nowIso = new Date().toISOString();

      const approval: ApprovalDoc = {
        id: approvalRef.id,
        organizationId: ctx.orgId,
        brandId: brand.id,
        brandName: brand.name,
        contentId: content.id,
        contentTitle: content.title,
        reviewType: input.reviewType,
        ...(input.reviewerId ? { reviewerId: input.reviewerId, reviewerName } : {}),
        status: "PENDING",
        submittedById: ctx.uid,
        submittedByName: ctx.member.displayName,
        submittedAt: nowIso,
        revisionNumber,
        ...(input.draftFileId ? { draftFileId: input.draftFileId } : {}),
        ...(input.draftUrl ? { draftUrl: input.draftUrl } : {}),
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      tx.set(approvalRef, approval);
      tx.update(contentRef, {
        latestApprovalStatus: "PENDING",
        ...(content.workflowStatus === "PLANNED" || content.workflowStatus === "IN_PRODUCTION"
          ? { workflowStatus: "IN_REVIEW" }
          : {}),
        updatedAt: nowIso,
      });

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "approval",
        entityId: approval.id,
        action: "APPROVAL_SUBMITTED",
        after: {
          brandId: approval.brandId,
          contentId: approval.contentId,
          reviewType: approval.reviewType,
          revisionNumber,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return approval;
    });

    if (created.reviewerId && created.reviewerId !== ctx.uid) {
      await emitNotificationsSafe(
        [
          {
            userId: created.reviewerId,
            type: "APPROVAL_REQUESTED",
            title: `${created.reviewType} Approval Requested`,
            message: `${created.brandName}: "${created.contentTitle}" (Rev ${created.revisionNumber}) awaits your review.`,
            entityType: "approval",
            entityId: created.id,
            brandId: created.brandId,
            brandName: created.brandName,
            linkHref: "/production/approvals",
            dedupeKey: `approval_req_${created.id}_${created.reviewerId}`,
          },
        ],
        ctx.orgId,
      );
    }

    return ok(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
