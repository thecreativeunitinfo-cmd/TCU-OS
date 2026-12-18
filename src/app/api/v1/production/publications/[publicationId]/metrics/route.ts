import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createPublicationMetricSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { buildLatestMetricsSnapshot } from "@/features/publishing/services/publishing-metrics";
import {
  CURRENT_SCHEMA_VERSION,
  type PublicationDoc,
  type PublicationMetricDoc,
} from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ publicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { publicationId } = await context.params;
    const pubSnap = await orgSubDoc("publications", publicationId, ctx.orgId).get();
    if (!pubSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Publication record not found.");
    }
    const publication = pubSnap.data() as PublicationDoc;
    assertPermission(ctx.member, "publishing", "read", publication.brandId);

    const metricsSnap = await orgCollection("publicationMetrics", ctx.orgId)
      .where("publicationId", "==", publicationId)
      .get();
    const metrics = metricsSnap.docs
      .map((d) => d.data() as PublicationMetricDoc)
      .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));

    return okList(metrics);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ publicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { publicationId } = await context.params;
    const input = createPublicationMetricSchema.parse(await req.json());

    const pubRef = orgSubDoc("publications", publicationId, ctx.orgId);
    const metricRef = orgCollection("publicationMetrics", ctx.orgId).doc();

    const metric = await getAdminDb().runTransaction(async (tx) => {
      const pubSnap = await tx.get(pubRef);
      if (!pubSnap.exists) {
        throw new AppError(404, "NOT_FOUND", "Publication record not found.");
      }

      const pub = pubSnap.data() as PublicationDoc;
      assertPermission(ctx.member, "publishing", "update", pub.brandId);

      if (pub.status !== "PUBLISHED") {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          "Metrics can only be recorded after a publication is marked PUBLISHED.",
        );
      }

      const nowIso = new Date().toISOString();
      const doc: PublicationMetricDoc = {
        id: metricRef.id,
        organizationId: ctx.orgId,
        publicationId,
        brandId: pub.brandId,
        brandName: pub.brandName,
        platform: pub.platform,
        capturedAt: input.capturedAt,
        ...(input.reach !== undefined ? { reach: input.reach } : {}),
        ...(input.views !== undefined ? { views: input.views } : {}),
        ...(input.likes !== undefined ? { likes: input.likes } : {}),
        ...(input.comments !== undefined ? { comments: input.comments } : {}),
        ...(input.shares !== undefined ? { shares: input.shares } : {}),
        ...(input.saves !== undefined ? { saves: input.saves } : {}),
        ...(input.storyFrames !== undefined ? { storyFrames: input.storyFrames } : {}),
        source: input.source,
        ...(input.notes ? { notes: input.notes } : {}),
        recordedById: ctx.uid,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: nowIso,
      };

      const latestSnapshot = buildLatestMetricsSnapshot(doc);
      tx.set(metricRef, doc);
      tx.update(pubRef, {
        latestMetrics: latestSnapshot,
        updatedAt: nowIso,
      });

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "publication",
        entityId: publicationId,
        action: "PUBLICATION_METRICS_RECORDED",
        after: {
          metricId: doc.id,
          capturedAt: doc.capturedAt,
          reach: doc.reach ?? null,
          views: doc.views ?? null,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return doc;
    });

    return ok(metric, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
