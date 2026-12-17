import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { fileCompleteSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { verifyR2ObjectExists } from "@/server/storage/r2";
import { MAX_FILE_SIZE_BYTES, mapFileCategoryToResource } from "@/server/storage/r2-policy";
import type { FileAssetDoc } from "@/types/domain";

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = fileCompleteSchema.parse(await req.json());
    const fileRef = orgSubDoc("fileAssets", input.fileId, ctx.orgId);

    const snap = await fileRef.get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "File asset record not found.");
    }

    const fileDoc = snap.data() as FileAssetDoc;
    const resource = mapFileCategoryToResource(fileDoc.category);
    assertPermission(ctx.member, resource, "create", fileDoc.brandId);

    if (fileDoc.uploadedById !== ctx.uid && !["OWNER", "ADMIN"].includes(ctx.member.role)) {
      throw new AppError(403, "FORBIDDEN", "Only the uploader or an Admin can finalize this file.");
    }

    if (fileDoc.status === "ARCHIVED") {
      throw new AppError(409, "CONFLICT", "Cannot finalize an archived file.");
    }

    const { contentLength } = await verifyR2ObjectExists(fileDoc.storageKey);
    if (contentLength <= 0 || contentLength > MAX_FILE_SIZE_BYTES) {
      throw new AppError(422, "VALIDATION_ERROR", "Uploaded file size is outside allowed bounds.");
    }

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const freshSnap = await tx.get(fileRef);
      const current = freshSnap.data() as FileAssetDoc;
      const next: FileAssetDoc = {
        ...current,
        sizeBytes: contentLength,
        status: "READY",
        updatedAt: new Date().toISOString(),
      };
      tx.set(fileRef, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "fileAsset",
        entityId: next.id,
        action: "FILE_UPLOAD_COMPLETED",
        after: {
          category: next.category,
          filename: next.filename,
          sizeBytes: next.sizeBytes,
          relatedEntityType: next.relatedEntityType,
          relatedEntityId: next.relatedEntityId,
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
