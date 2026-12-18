import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { resolveCommunicationSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { CommunicationDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ communicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { communicationId } = await context.params;
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const input = resolveCommunicationSchema.parse(body);
    const ref = orgSubDoc("communications", communicationId, ctx.orgId);

    const resolved = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Communication log not found.");
      }

      const existing = snap.data() as CommunicationDoc;
      assertPermission(ctx.member, "communications", "update", existing.brandId);

      const nowIso = new Date().toISOString();
      const next: CommunicationDoc = {
        ...existing,
        status: "RESOLVED",
        pendingFrom: "NONE",
        resolvedAt: nowIso,
        resolvedById: ctx.uid,
        ...(input.resolutionNotes ? { resolutionNotes: input.resolutionNotes } : {}),
        updatedAt: nowIso,
      };

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "communication",
        entityId: communicationId,
        action: "COMMUNICATION_RESOLVED",
        before: { status: existing.status, pendingFrom: existing.pendingFrom },
        after: { status: "RESOLVED", pendingFrom: "NONE", resolvedAt: nowIso },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    return ok(resolved);
  } catch (err) {
    return handleApiError(err);
  }
}
