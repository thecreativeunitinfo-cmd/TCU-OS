import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateBrandSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg, syncDenormalizedBrandName } from "@/features/brands/services/brand-sync";
import type { BrandDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "read", brandId);

    const brand = await requireBrandInOrg(brandId, ctx.orgId);
    return ok(brand);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "update", brandId);

    const input = updateBrandSchema.parse(await req.json());
    const brandRef = orgSubDoc("brands", brandId, ctx.orgId);

    let nameChangedTo: string | null = null;

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(brandRef);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", `Brand ${brandId} not found.`);
      }

      const existing = snap.data() as BrandDoc;
      if (input.name && input.name !== existing.name) {
        nameChangedTo = input.name;
      }

      const nowIso = new Date().toISOString();
      const next: BrandDoc = {
        ...existing,
        ...input,
        brandCode: existing.brandCode, // immutable
        updatedAt: nowIso,
      };

      if (input.advanceReceived === false) {
        next.advanceAmountPaise = 0;
      }

      if (input.status === "ARCHIVED") {
        next.archivedAt = existing.archivedAt ?? nowIso;
      } else if (input.status && existing.status === "ARCHIVED") {
        delete next.archivedAt;
      }

      const auditAction =
        existing.status === "ARCHIVED" && input.status && input.status !== "ARCHIVED"
          ? "BRAND_RESTORED"
          : input.status === "ARCHIVED" && existing.status !== "ARCHIVED"
            ? "BRAND_ARCHIVED"
            : "BRAND_UPDATED";

      tx.set(brandRef, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "brand",
        entityId: brandId,
        action: auditAction,
        before: { name: existing.name, status: existing.status, packageName: existing.packageName },
        after: { name: next.name, status: next.status, packageName: next.packageName },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    if (nameChangedTo) {
      await syncDenormalizedBrandName(ctx.orgId, brandId, nameChangedTo);
    }

    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
