import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { ContentItemDoc } from "@/types/domain";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ contentId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { contentId } = await context.params;
    const ref = orgSubDoc("contentItems", contentId, ctx.orgId);

    const archived = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Content item not found.");
      }

      const existing = snap.data() as ContentItemDoc;
      assertPermission(ctx.member, "content", "delete", existing.brandId);

      if (existing.archivedAt) {
        return existing;
      }

      const nowIso = new Date().toISOString();
      const next: ContentItemDoc = {
        ...existing,
        archivedAt: nowIso,
        updatedAt: nowIso,
      };

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "contentItem",
        entityId: contentId,
        action: "CONTENT_ARCHIVED",
        before: { workflowStatus: existing.workflowStatus },
        after: { archivedAt: next.archivedAt },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(archived);
  } catch (err) {
    return handleApiError(err);
  }
}
