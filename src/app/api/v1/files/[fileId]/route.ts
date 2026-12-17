import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { mapFileCategoryToResource } from "@/server/storage/r2-policy";
import type { FileAssetDoc } from "@/types/domain";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ fileId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { fileId } = await context.params;
    const fileRef = orgSubDoc("fileAssets", fileId, ctx.orgId);

    const archived = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(fileRef);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "File asset not found.");
      }

      const fileDoc = snap.data() as FileAssetDoc;
      const resource = mapFileCategoryToResource(fileDoc.category);
      assertPermission(ctx.member, resource, "delete", fileDoc.brandId);

      if (fileDoc.status === "ARCHIVED") {
        return fileDoc;
      }

      const nowIso = new Date().toISOString();
      const next: FileAssetDoc = {
        ...fileDoc,
        status: "ARCHIVED",
        archivedAt: nowIso,
        updatedAt: nowIso,
      };
      tx.set(fileRef, next);

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "fileAsset",
        entityId: fileDoc.id,
        action: "FILE_ASSET_ARCHIVED",
        before: { status: fileDoc.status, filename: fileDoc.filename },
        after: { status: next.status, archivedAt: next.archivedAt },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok({ fileId: archived.id, status: archived.status, archivedAt: archived.archivedAt });
  } catch (err) {
    return handleApiError(err);
  }
}
