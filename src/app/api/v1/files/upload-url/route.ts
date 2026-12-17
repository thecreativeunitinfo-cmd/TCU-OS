import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { fileUploadUrlSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { createR2PresignedUploadUrl, PRESIGNED_URL_TTL_SECONDS } from "@/server/storage/r2";
import {
  buildR2ObjectKey,
  isAllowedMimeType,
  mapFileCategoryToResource,
  sanitizeFilename,
} from "@/server/storage/r2-policy";
import { CURRENT_SCHEMA_VERSION, type FileAssetDoc } from "@/types/domain";

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = fileUploadUrlSchema.parse(await req.json());

    if (!isAllowedMimeType(input.mimeType)) {
      throw new AppError(422, "VALIDATION_ERROR", `Unsupported MIME type: ${input.mimeType}`);
    }

    const resource = mapFileCategoryToResource(input.category);
    assertPermission(ctx.member, resource, "create", input.brandId);

    const fileRef = orgCollection("fileAssets", ctx.orgId).doc();
    const safeFilename = sanitizeFilename(input.filename);
    const storageKey = buildR2ObjectKey({
      orgId: ctx.orgId,
      category: input.category,
      entityId: input.relatedEntityId,
      fileId: fileRef.id,
      filename: safeFilename,
      brandId: input.brandId,
    });

    const uploadUrl = await createR2PresignedUploadUrl({
      key: storageKey,
      mimeType: input.mimeType,
      contentLength: input.sizeBytes,
    });

    const nowIso = new Date().toISOString();
    const fileDoc: FileAssetDoc = {
      id: fileRef.id,
      organizationId: ctx.orgId,
      brandId: input.brandId,
      storageKey,
      filename: safeFilename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      category: input.category,
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId,
      uploadedById: ctx.uid,
      status: "PENDING",
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await fileRef.set(fileDoc);

    return ok(
      {
        fileId: fileDoc.id,
        storageKey: fileDoc.storageKey,
        uploadUrl,
        expiresInSeconds: PRESIGNED_URL_TTL_SECONDS,
      },
      201,
    );
  } catch (err) {
    return handleApiError(err);
  }
}
