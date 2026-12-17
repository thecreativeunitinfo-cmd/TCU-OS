import type { Resource } from "@/server/permissions/rbac";
import type { FileCategory } from "@/types/domain";

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MiB

const ALLOWED_MIME_PREFIXES = ["image/", "video/"] as const;
const ALLOWED_EXACT_MIMES = new Set<string>([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function isAllowedMimeType(mimeType: string): boolean {
  const normalized = mimeType.trim().toLowerCase();
  if (ALLOWED_EXACT_MIMES.has(normalized)) return true;
  return ALLOWED_MIME_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function sanitizeFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? "file";
  const cleaned = base
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.length > 0 ? cleaned.slice(0, 120) : "file";
}

export function buildR2ObjectKey(params: {
  orgId: string;
  category: FileCategory;
  entityId: string;
  fileId: string;
  filename: string;
  brandId?: string;
}): string {
  const safeName = sanitizeFilename(params.filename);
  const scopeSegment = params.brandId
    ? `brands/${params.brandId}`
    : `entities/${params.entityId}`;
  return `organizations/${params.orgId}/${scopeSegment}/${params.category}/${params.fileId}-${safeName}`;
}

export function mapFileCategoryToResource(category: FileCategory): Resource {
  switch (category) {
    case "invoices":
      return "invoices";
    case "receipts":
      return "expenses";
    case "logos":
      return "brands";
    case "briefs":
    case "drafts":
    case "finals":
      return "content";
  }
}
