import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateMyProfileSchema } from "@/lib/validation/schemas";
import { isAuthEnabled } from "@/server/auth/auth-flag";
import { invalidateSessionCacheByUid, requireSession } from "@/server/auth/session";
import { getAdminAuth, getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { getEffectivePermissionSummary } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import type { MemberDoc } from "@/types/domain";

export async function GET() {
  try {
    const ctx = await requireSession();
    return ok({
      uid: ctx.uid,
      email: ctx.email,
      organizationId: ctx.orgId,
      member: ctx.member,
      permissions: getEffectivePermissionSummary(ctx.member),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = updateMyProfileSchema.parse(await req.json());
    const nowIso = new Date().toISOString();

    const memberRef = orgSubDoc("members", ctx.uid, ctx.orgId);
    const snap = await memberRef.get();

    if (!snap.exists) {
      if (isAuthEnabled()) {
        throw new AppError(404, "NOT_FOUND", "Organization member record not found.");
      }

      // Local dev bypass mode without seeded member doc
      const simulated: MemberDoc = {
        ...ctx.member,
        ...(input.displayName ? { displayName: input.displayName } : {}),
        ...(input.specialty !== undefined
          ? input.specialty
            ? { specialty: input.specialty }
            : { specialty: undefined }
          : {}),
        ...(input.photoUrl !== undefined
          ? input.photoUrl
            ? { photoUrl: input.photoUrl }
            : { photoUrl: undefined }
          : {}),
        updatedAt: nowIso,
      };
      return ok({
        uid: ctx.uid,
        email: ctx.email,
        organizationId: ctx.orgId,
        member: simulated,
        permissions: getEffectivePermissionSummary(simulated),
      });
    }

    const existing = snap.data() as MemberDoc;
    const firestoreUpdates: Record<string, unknown> = {
      updatedAt: nowIso,
    };
    if (input.displayName !== undefined) {
      firestoreUpdates.displayName = input.displayName;
    }
    if (input.specialty !== undefined) {
      firestoreUpdates.specialty = input.specialty ? input.specialty : FieldValue.delete();
    }
    if (input.photoUrl !== undefined) {
      firestoreUpdates.photoUrl = input.photoUrl ? input.photoUrl : FieldValue.delete();
    }

    const db = getAdminDb();
    await db.runTransaction(async (tx) => {
      tx.update(memberRef, firestoreUpdates);
      if (input.displayName !== undefined || input.photoUrl !== undefined) {
        const userRef = db.collection("users").doc(ctx.uid);
        tx.set(
          userRef,
          {
            uid: ctx.uid,
            ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
            ...(input.photoUrl !== undefined ? { photoURL: input.photoUrl ?? null } : {}),
            updatedAt: nowIso,
          },
          { merge: true },
        );
      }
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "member",
        entityId: ctx.uid,
        action: "PROFILE_UPDATED",
        before: {
          displayName: existing.displayName,
          specialty: existing.specialty ?? null,
          hasPhoto: Boolean(existing.photoUrl),
        },
        after: {
          displayName: input.displayName ?? existing.displayName,
          specialty:
            input.specialty !== undefined
              ? input.specialty || null
              : (existing.specialty ?? null),
          hasPhoto:
            input.photoUrl !== undefined
              ? Boolean(input.photoUrl)
              : Boolean(existing.photoUrl),
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    if (isAuthEnabled() && input.displayName !== undefined) {
      try {
        await getAdminAuth().updateUser(ctx.uid, { displayName: input.displayName });
      } catch (err) {
        console.warn("Non-fatal Firebase Auth displayName sync error:", err);
      }
    }

    const nextMember: MemberDoc = {
      ...existing,
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      updatedAt: nowIso,
    };
    if (input.specialty !== undefined) {
      if (input.specialty) nextMember.specialty = input.specialty;
      else delete nextMember.specialty;
    }
    if (input.photoUrl !== undefined) {
      if (input.photoUrl) nextMember.photoUrl = input.photoUrl;
      else delete nextMember.photoUrl;
    }

    invalidateSessionCacheByUid(ctx.uid);
    return ok({
      uid: ctx.uid,
      email: ctx.email,
      organizationId: ctx.orgId,
      member: nextMember,
      permissions: getEffectivePermissionSummary(nextMember),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
