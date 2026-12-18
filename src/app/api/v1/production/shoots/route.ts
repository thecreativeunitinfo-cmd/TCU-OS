import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createShootSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { emitNotificationsSafe } from "@/features/notifications/services/notification-writer";
import { detectCrewConflicts } from "@/features/shoots/services/shoot-conflicts";
import { CURRENT_SCHEMA_VERSION, type ShootDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "shoots", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const status = sp.get("status");
    const crewUid = sp.get("crewUid");
    const from = sp.get("from");
    const to = sp.get("to");

    let query = orgCollection("shoots", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "shoots", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let shoots = snap.docs.map((d) => d.data() as ShootDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      shoots = shoots.filter(
        (s) => allowed.has(s.brandId) || s.crew.some((c) => c.uid === ctx.uid),
      );
    }

    shoots = shoots.filter((s) => {
      if (status && s.status !== status) return false;
      if (crewUid && !s.crew.some((c) => c.uid === crewUid)) return false;
      if (from && s.startsAt < from) return false;
      if (to && s.startsAt > to) return false;
      return true;
    });

    shoots.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return okList(shoots);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createShootSchema.parse(await req.json());
    assertPermission(ctx.member, "shoots", "create", input.brandId);

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);

    // Validate linked contentIds belong to the same org & brand if provided
    if (input.contentIds.length > 0) {
      const contentSnap = await orgCollection("contentItems", ctx.orgId)
        .where("brandId", "==", brand.id)
        .get();
      const validIds = new Set(contentSnap.docs.map((d) => d.id));
      for (const cid of input.contentIds) {
        if (!validIds.has(cid)) {
          throw new AppError(
            422,
            "VALIDATION_ERROR",
            `Linked content item ${cid} does not belong to brand ${brand.id}.`,
          );
        }
      }
    }

    const existingShootsSnap = await orgCollection("shoots", ctx.orgId).get();
    const existingShoots = existingShootsSnap.docs.map((d) => d.data() as ShootDoc);
    const conflicts = detectCrewConflicts({
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      crewUids: input.crew.map((c) => c.uid),
      existingShoots,
    });

    const ref = orgCollection("shoots", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const shoot: ShootDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      brandId: brand.id,
      brandName: brand.name,
      title: input.title,
      shootType: input.shootType,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      timezone: input.timezone,
      location: input.location,
      status: input.status,
      shotList: input.shotList,
      props: input.props,
      crew: input.crew,
      contentIds: input.contentIds,
      ...(input.notes ? { notes: input.notes } : {}),
      createdById: ctx.uid,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, shoot);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "shoot",
        entityId: shoot.id,
        action: "SHOOT_CREATED",
        after: {
          brandId: shoot.brandId,
          title: shoot.title,
          startsAt: shoot.startsAt,
          status: shoot.status,
          crewCount: shoot.crew.length,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    const crewNotifications = shoot.crew
      .filter((member) => member.uid && member.uid !== ctx.uid)
      .map((member) => ({
        userId: member.uid,
        type: "SHOOT_ASSIGNED" as const,
        title: "Assigned to Shoot Crew",
        message: `${shoot.brandName}: "${shoot.title}" (${member.responsibility}) at ${shoot.location}.`,
        entityType: "shoot",
        entityId: shoot.id,
        brandId: shoot.brandId,
        brandName: shoot.brandName,
        linkHref: "/production/shoots",
        dedupeKey: `shoot_assigned_${shoot.id}_${member.uid}`,
      }));

    if (crewNotifications.length > 0) {
      await emitNotificationsSafe(crewNotifications, ctx.orgId);
    }

    return ok({ shoot, conflicts }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
