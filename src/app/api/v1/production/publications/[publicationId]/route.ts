import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updatePublicationSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { validatePublicationState } from "@/features/publishing/services/publishing-metrics";
import type { PublicationDoc, PublicationMetricDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ publicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { publicationId } = await context.params;
    const snap = await orgSubDoc("publications", publicationId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Publication record not found.");
    }

    const publication = snap.data() as PublicationDoc;
    assertPermission(ctx.member, "publishing", "read", publication.brandId);

    const metricsSnap = await orgCollection("publicationMetrics", ctx.orgId)
      .where("publicationId", "==", publicationId)
      .get();

    const metrics = metricsSnap.docs
      .map((d) => d.data() as PublicationMetricDoc)
      .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));

    return ok({ publication, metrics });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ publicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { publicationId } = await context.params;
    const input = updatePublicationSchema.parse(await req.json());
    const ref = orgSubDoc("publications", publicationId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Publication record not found.");
      }

      const existing = snap.data() as PublicationDoc;
      assertPermission(ctx.member, "publishing", "update", existing.brandId);

      const nextStatus = input.status ?? existing.status;
      const nextScheduledAt =
        input.scheduledAt === null ? undefined : (input.scheduledAt ?? existing.scheduledAt);
      const nextPostUrl = input.postUrl === null ? undefined : (input.postUrl ?? existing.postUrl);

      validatePublicationState({
        status: nextStatus,
        scheduledAt: nextScheduledAt,
        publishedAt: existing.publishedAt,
        postUrl: nextPostUrl,
      });

      const nowIso = new Date().toISOString();
      const next: PublicationDoc = {
        ...existing,
        platform: input.platform ?? existing.platform,
        status: nextStatus,
        updatedAt: nowIso,
      };

      if (nextScheduledAt) {
        next.scheduledAt = nextScheduledAt;
      } else {
        delete next.scheduledAt;
      }
      if (nextPostUrl) {
        next.postUrl = nextPostUrl;
      } else {
        delete next.postUrl;
      }

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "publication",
        entityId: publicationId,
        action: "PUBLICATION_UPDATED",
        before: { status: existing.status, scheduledAt: existing.scheduledAt ?? null },
        after: { status: next.status, scheduledAt: next.scheduledAt ?? null },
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
