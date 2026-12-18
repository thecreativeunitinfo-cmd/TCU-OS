import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateContentItemSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { assertContentStatusTransition } from "@/features/content/services/content-workflow";
import type { ContentItemDoc, MemberDoc, PublicationDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ contentId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { contentId } = await context.params;
    const snap = await orgSubDoc("contentItems", contentId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Content item not found.");
    }

    const item = snap.data() as ContentItemDoc;
    assertPermission(ctx.member, "content", "read", item.brandId);

    const pubsSnap = await orgCollection("publications", ctx.orgId)
      .where("contentId", "==", contentId)
      .get();
    const publications = pubsSnap.docs.map((d) => d.data() as PublicationDoc);

    return ok({ item, publications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ contentId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { contentId } = await context.params;
    const input = updateContentItemSchema.parse(await req.json());
    const ref = orgSubDoc("contentItems", contentId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Content item not found.");
      }

      const existing = snap.data() as ContentItemDoc;
      assertPermission(ctx.member, "content", "update", existing.brandId);

      if (input.workflowStatus) {
        assertContentStatusTransition({
          from: existing.workflowStatus,
          to: input.workflowStatus,
          cancellationReason: input.cancellationReason,
        });
      }

      // Manual delivery exception requires higher operational authorization ("approve" or deliverablePlans update)
      if (input.manualDeliveryException !== undefined) {
        assertPermission(ctx.member, "deliverablePlans", "update", existing.brandId);
      }

      let nextOwnerName = existing.ownerName;
      if (input.ownerId === null) {
        nextOwnerName = undefined;
      } else if (input.ownerId && input.ownerId !== existing.ownerId) {
        const ownerSnap = await tx.get(orgSubDoc("members", input.ownerId, ctx.orgId));
        if (!ownerSnap.exists) {
          throw new AppError(422, "VALIDATION_ERROR", "Assigned owner not found.");
        }
        nextOwnerName = (ownerSnap.data() as MemberDoc).displayName;
      }

      const nowIso = new Date().toISOString();
      const next: ContentItemDoc = {
        ...existing,
        title: input.title ?? existing.title,
        contentType: input.contentType ?? existing.contentType,
        platforms: input.platforms ?? existing.platforms,
        brief: input.brief ?? existing.brief,
        referenceUrls: input.referenceUrls ?? existing.referenceUrls,
        caption: input.caption ?? existing.caption,
        cta: input.cta ?? existing.cta,
        hashtags: input.hashtags ?? existing.hashtags,
        priority: input.priority ?? existing.priority,
        workflowStatus: input.workflowStatus ?? existing.workflowStatus,
        cancellationReason:
          input.workflowStatus === "CANCELLED"
            ? input.cancellationReason
            : input.workflowStatus
              ? undefined
              : existing.cancellationReason,
        plannedDate:
          input.plannedDate === null ? undefined : (input.plannedDate ?? existing.plannedDate),
        targetPublishDate:
          input.targetPublishDate === null
            ? undefined
            : (input.targetPublishDate ?? existing.targetPublishDate),
        ownerId: input.ownerId === null ? undefined : (input.ownerId ?? existing.ownerId),
        ownerName: nextOwnerName,
        campaignName:
          input.campaignName === null ? undefined : (input.campaignName ?? existing.campaignName),
        manualDeliveryException:
          input.manualDeliveryException === null
            ? undefined
            : input.manualDeliveryException
              ? {
                  delivered: input.manualDeliveryException.delivered,
                  reason: input.manualDeliveryException.reason,
                  markedById: ctx.uid,
                  markedAt: nowIso,
                }
              : existing.manualDeliveryException,
        updatedAt: nowIso,
      };

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "contentItem",
        entityId: contentId,
        action:
          input.workflowStatus && input.workflowStatus !== existing.workflowStatus
            ? "CONTENT_STATUS_CHANGED"
            : "CONTENT_UPDATED",
        before: {
          workflowStatus: existing.workflowStatus,
          ownerId: existing.ownerId,
          manualDeliveryException: existing.manualDeliveryException ?? null,
        },
        after: {
          workflowStatus: next.workflowStatus,
          ownerId: next.ownerId,
          manualDeliveryException: next.manualDeliveryException ?? null,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
