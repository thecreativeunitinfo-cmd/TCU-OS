import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateShootSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { detectCrewConflicts } from "@/features/shoots/services/shoot-conflicts";
import type { ContentItemDoc, ShootDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ shootId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { shootId } = await context.params;
    const snap = await orgSubDoc("shoots", shootId, ctx.orgId).get();

    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Shoot not found.");
    }

    const shoot = snap.data() as ShootDoc;
    assertPermission(ctx.member, "shoots", "read", shoot.brandId);

    let linkedContent: ContentItemDoc[] = [];
    if (shoot.contentIds.length > 0) {
      const contentSnap = await orgCollection("contentItems", ctx.orgId)
        .where("brandId", "==", shoot.brandId)
        .get();
      const wanted = new Set(shoot.contentIds);
      linkedContent = contentSnap.docs
        .map((d) => d.data() as ContentItemDoc)
        .filter((c) => wanted.has(c.id));
    }

    return ok({ shoot, linkedContent });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ shootId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { shootId } = await context.params;
    const input = updateShootSchema.parse(await req.json());
    const ref = orgSubDoc("shoots", shootId, ctx.orgId);

    const existingSnap = await ref.get();
    if (!existingSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Shoot not found.");
    }
    const existing = existingSnap.data() as ShootDoc;
    assertPermission(ctx.member, "shoots", "update", existing.brandId);

    const nextStartsAt = input.startsAt ?? existing.startsAt;
    const nextEndsAt = input.endsAt ?? existing.endsAt;
    if (Date.parse(nextEndsAt) <= Date.parse(nextStartsAt)) {
      throw new AppError(422, "VALIDATION_ERROR", "Shoot endsAt must be after startsAt.");
    }

    const nextCrew = input.crew ?? existing.crew;
    const nextStatus = input.status ?? existing.status;

    let conflicts = [] as ReturnType<typeof detectCrewConflicts>;
    if (nextStatus !== "CANCELLED" && nextCrew.length > 0) {
      const allShootsSnap = await orgCollection("shoots", ctx.orgId).get();
      conflicts = detectCrewConflicts({
        shootId,
        startsAt: nextStartsAt,
        endsAt: nextEndsAt,
        crewUids: nextCrew.map((c) => c.uid),
        existingShoots: allShootsSnap.docs.map((d) => d.data() as ShootDoc),
      });
    }

    const nowIso = new Date().toISOString();
    const nextRawFootage = input.rawFootage
      ? {
          ...(input.rawFootage.driveUrl ? { driveUrl: input.rawFootage.driveUrl } : {}),
          ...(input.rawFootage.notes ? { notes: input.rawFootage.notes } : {}),
          handoffAt: nowIso,
          handoffById: ctx.uid,
        }
      : existing.rawFootage;

    const updated = await getAdminDb().runTransaction(async (tx) => {
      const next: ShootDoc = {
        ...existing,
        title: input.title ?? existing.title,
        shootType: input.shootType ?? existing.shootType,
        startsAt: nextStartsAt,
        endsAt: nextEndsAt,
        timezone: input.timezone ?? existing.timezone,
        location: input.location ?? existing.location,
        status: nextStatus,
        shotList: input.shotList ?? existing.shotList,
        props: input.props ?? existing.props,
        crew: nextCrew,
        contentIds: input.contentIds ?? existing.contentIds,
        ...(nextRawFootage ? { rawFootage: nextRawFootage } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        updatedAt: nowIso,
      };

      tx.set(ref, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "shoot",
        entityId: shootId,
        action: input.status && input.status !== existing.status ? "SHOOT_STATUS_CHANGED" : "SHOOT_UPDATED",
        before: {
          status: existing.status,
          startsAt: existing.startsAt,
          crewCount: existing.crew.length,
        },
        after: {
          status: next.status,
          startsAt: next.startsAt,
          crewCount: next.crew.length,
          hasRawFootage: Boolean(next.rawFootage?.driveUrl),
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
      return next;
    });

    return ok({ shoot: updated, conflicts });
  } catch (err) {
    return handleApiError(err);
  }
}
