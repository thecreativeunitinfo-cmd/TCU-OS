import { describe, expect, it } from "vitest";
import { fileUploadUrlSchema } from "@/lib/validation/schemas";
import {
  buildR2ObjectKey,
  isAllowedMimeType,
  mapFileCategoryToResource,
  sanitizeFilename,
} from "@/server/storage/r2-policy";

describe("Cloudflare R2 storage policies", () => {
  it("allows permitted image, video, and PDF MIME types and rejects executables/scripts", () => {
    expect(isAllowedMimeType("image/png")).toBe(true);
    expect(isAllowedMimeType("video/mp4")).toBe(true);
    expect(isAllowedMimeType("application/pdf")).toBe(true);
    expect(isAllowedMimeType("application/javascript")).toBe(false);
    expect(isAllowedMimeType("text/html")).toBe(false);
  });

  it("sanitizes path traversal and unsafe characters from filenames", () => {
    expect(sanitizeFilename("../../secret\\draft v1 (final).mp4")).toBe("draft-v1-final-.mp4");
    expect(sanitizeFilename("   ")).toBe("file");
  });

  it("builds deterministic org-scoped R2 object keys", () => {
    const key = buildR2ObjectKey({
      orgId: "tcu",
      category: "drafts",
      entityId: "content-123",
      fileId: "file-abc",
      filename: "Reel Cut 01.mp4",
      brandId: "BR01",
    });
    expect(key).toBe("organizations/tcu/brands/BR01/drafts/file-abc-Reel-Cut-01.mp4");
  });

  it("maps file categories to strict RBAC resources", () => {
    expect(mapFileCategoryToResource("invoices")).toBe("invoices");
    expect(mapFileCategoryToResource("receipts")).toBe("expenses");
    expect(mapFileCategoryToResource("logos")).toBe("brands");
    expect(mapFileCategoryToResource("drafts")).toBe("content");
  });

  it("validates upload-url schema bounds (50 MiB max)", () => {
    expect(
      fileUploadUrlSchema.safeParse({
        filename: "invoice.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
        category: "invoices",
        relatedEntityType: "invoice",
        relatedEntityId: "inv-1",
        brandId: "BR01",
      }).success,
    ).toBe(true);

    expect(
      fileUploadUrlSchema.safeParse({
        filename: "huge.mp4",
        mimeType: "video/mp4",
        sizeBytes: 60 * 1024 * 1024,
        category: "drafts",
        relatedEntityType: "content",
        relatedEntityId: "cnt-1",
      }).success,
    ).toBe(false);
  });
});
