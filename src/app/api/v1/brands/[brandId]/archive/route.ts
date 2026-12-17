import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { BrandDoc } from "@/types/domain";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "delete", brandId);

    const brandRef = orgSubDoc("brands", brandId, ctx.orgId);

    const archived = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(brandRef);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", `Brand ${brandId} not found.`);
      }

      const existing = snap.data() as BrandDoc;
      if (existing.status === "ARCHIVED" && existing.archivedAt) {
        return existing;
      }

      const nowIso = new Date().toISOString();
      const next: BrandDoc = {
        ...existing,
        status: "ARCHIVED",
        archivedAt: nowIso,
        updatedAt: nowIso,
      };

      tx.set(brandRef, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "brand",
        entityId: brandId,
        action: "BRAND_ARCHIVED",
        before: { status: existing.status },
        after: { status: next.status, archivedAt: next.archivedAt },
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
