import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { createR2PresignedDownloadUrl, PRESIGNED_URL_TTL_SECONDS } from "@/server/storage/r2";
import { mapFileCategoryToResource } from "@/server/storage/r2-policy";
import type { FileAssetDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ fileId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { fileId } = await context.params;
    const snap = await orgSubDoc("fileAssets", fileId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "File asset not found.");
    }

    const fileDoc = snap.data() as FileAssetDoc;
    if (fileDoc.status !== "READY") {
      throw new AppError(404, "NOT_FOUND", "File asset is not available for download.");
    }

    const resource = mapFileCategoryToResource(fileDoc.category);
    assertPermission(ctx.member, resource, "read", fileDoc.brandId);

    const downloadUrl = await createR2PresignedDownloadUrl({
      key: fileDoc.storageKey,
      filename: fileDoc.filename,
    });

    return ok({
      fileId: fileDoc.id,
      filename: fileDoc.filename,
      mimeType: fileDoc.mimeType,
      downloadUrl,
      expiresInSeconds: PRESIGNED_URL_TTL_SECONDS,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
