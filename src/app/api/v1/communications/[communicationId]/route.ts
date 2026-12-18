import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateCommunicationSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { BrandContactDoc, CommunicationDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ communicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { communicationId } = await context.params;
    const snap = await orgSubDoc("communications", communicationId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Communication log not found.");
    }

    const comm = snap.data() as CommunicationDoc;
    assertPermission(ctx.member, "communications", "read", comm.brandId);
    return ok(comm);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ communicationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { communicationId } = await context.params;
    const input = updateCommunicationSchema.parse(await req.json());
    const ref = orgSubDoc("communications", communicationId, ctx.orgId);

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "Communication log not found.");
      }

      const existing = snap.data() as CommunicationDoc;
      assertPermission(ctx.member, "communications", "update", existing.brandId);

      let nextContactId = existing.contactId;
      let nextContactName = existing.contactName;
      if (input.contactId === null) {
        nextContactId = undefined;
        nextContactName = undefined;
      } else if (input.contactId && input.contactId !== existing.contactId) {
        const cSnap = await tx.get(orgSubDoc("brandContacts", input.contactId, ctx.orgId));
        nextContactId = input.contactId;
        nextContactName = cSnap.exists ? (cSnap.data() as BrandContactDoc).name : undefined;
      }

      const nowIso = new Date().toISOString();
      const next: CommunicationDoc = {
        ...existing,
        occurredAt: input.occurredAt ?? existing.occurredAt,
        channel: input.channel ?? existing.channel,
        summary: input.summary ?? existing.summary,
        pendingFrom: input.pendingFrom ?? existing.pendingFrom,
        status: input.status ?? existing.status,
        updatedAt: nowIso,
      };

      if (nextContactId) {
        next.contactId = nextContactId;
      } else {
        delete next.contactId;
      }
      if (nextContactName) {
        next.contactName = nextContactName;
      } else {
        delete next.contactName;
      }

      if (input.followUpAt === null) {
        delete next.followUpAt;
      } else if (input.followUpAt) {
        next.followUpAt = input.followUpAt;
      }

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "communication",
        entityId: communicationId,
        action: "COMMUNICATION_UPDATED",
        before: { status: existing.status, pendingFrom: existing.pendingFrom },
        after: { status: next.status, pendingFrom: next.pendingFrom },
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
