import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { markPublishedSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { ContentItemDoc, PublicationDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ publicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { publicationId } = await context.params;
    const input = markPublishedSchema.parse(await req.json());
    const pubRef = orgSubDoc("publications", publicationId, ctx.orgId);

    const published = await getAdminDb().runTransaction(async (tx) => {
      const pubSnap = await tx.get(pubRef);
      if (!pubSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Publication record not found.");
      }

      const existing = pubSnap.data() as PublicationDoc;
      assertPermission(ctx.member, "publishing", "update", existing.brandId);

      if (existing.status === "CANCELLED") {
        throw new AppError(409, "CONFLICT", "Cancelled publications cannot be marked published.");
      }

      const contentRef = orgSubDoc("contentItems", existing.contentId, ctx.orgId);
      const contentSnap = await tx.get(contentRef);

      const nowIso = new Date().toISOString();
      const publisherId = input.publishedById ?? ctx.uid;
      const nextPub: PublicationDoc = {
        ...existing,
        status: "PUBLISHED",
        publishedAt: input.publishedAt,
        publishedById: publisherId,
        postUrl: input.postUrl,
        updatedAt: nowIso,
      };

      tx.set(pubRef, nextPub);

      if (contentSnap.exists) {
        const content = contentSnap.data() as ContentItemDoc;
        if (
          content.workflowStatus === "APPROVED" ||
          content.workflowStatus === "READY_TO_PUBLISH" ||
          content.workflowStatus === "IN_REVIEW"
        ) {
          tx.update(contentRef, {
            workflowStatus: "PUBLISHED",
            updatedAt: nowIso,
          });
        }
      }

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "publication",
        entityId: publicationId,
        action: "PUBLICATION_MARKED_PUBLISHED",
        before: { status: existing.status, postUrl: existing.postUrl ?? null },
        after: {
          status: "PUBLISHED",
          publishedAt: input.publishedAt,
          postUrl: input.postUrl,
          publishedById: publisherId,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return nextPub;
    });

    return ok(published);
  } catch (err) {
    return handleApiError(err);
  }
}
