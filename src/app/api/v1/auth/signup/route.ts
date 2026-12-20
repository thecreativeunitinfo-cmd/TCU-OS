import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { signupRequestSchema } from "@/lib/validation/schemas";
import { buildMemberDoc, canBootstrapInitialOwner } from "@/server/auth/provision-member";
import { getAdminAuth, getAdminDb, getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import type { InvitationDoc } from "@/types/domain";

export async function POST(req: NextRequest) {
  try {
    const input = signupRequestSchema.parse(await req.json());
    const orgId = getOrgId();
    const adminAuth = getAdminAuth();
    const db = getAdminDb();

    try {
      await adminAuth.getUserByEmail(input.email);
      throw new AppError(
        409,
        "CONFLICT",
        "An account with this email already exists. Please sign in instead.",
      );
    } catch (err) {
      if (err instanceof AppError) throw err;
      const code = (err as { code?: string }).code;
      if (code && code !== "auth/user-not-found") {
        throw err;
      }
    }

    const inviteSnap = await orgCollection("invitations", orgId)
      .where("email", "==", input.email)
      .where("status", "==", "PENDING")
      .limit(1)
      .get();

    const inviteDoc = inviteSnap.empty ? null : inviteSnap.docs[0]!;
    const rawInvite = inviteDoc ? (inviteDoc.data() as InvitationDoc) : null;
    const activeInvite =
      rawInvite && Date.parse(rawInvite.expiresAt) >= Date.now() ? rawInvite : null;

    if (inviteDoc && rawInvite && !activeInvite) {
      await inviteDoc.ref.update({ status: "EXPIRED", updatedAt: new Date().toISOString() });
    }

    const allowBootstrap = activeInvite
      ? false
      : await canBootstrapInitialOwner({ email: input.email, orgId });

    if (!activeInvite && !allowBootstrap) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "An active invitation from an Owner or Admin is required to create an account.",
      );
    }

    const fallbackRole = activeInvite ? activeInvite.role : "FOUNDER_DIRECTOR";

    const resolvedName = input.displayName || activeInvite?.displayName || input.email;

    const userRecord = await adminAuth.createUser({
      email: input.email,
      password: input.password,
      displayName: resolvedName,
      emailVerified: false,
    });

    const nowIso = new Date().toISOString();
    const memberRef = orgSubDoc("members", userRecord.uid, orgId);
    const userRef = db.collection("users").doc(userRecord.uid);
    const newMember = buildMemberDoc({
      uid: userRecord.uid,
      orgId,
      email: input.email,
      displayName: resolvedName,
      nowIso,
      invite: activeInvite,
      fallbackRole,
    });

    try {
      await db.runTransaction(async (tx) => {
        tx.set(memberRef, newMember);
        tx.set(
          userRef,
          {
            uid: userRecord.uid,
            displayName: resolvedName,
            email: input.email,
            photoURL: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          { merge: true },
        );

        if (inviteDoc && activeInvite) {
          tx.update(inviteDoc.ref, {
            status: "ACCEPTED",
            acceptedAt: nowIso,
            acceptedByUid: userRecord.uid,
            updatedAt: nowIso,
          });
        }

        await recordAuditEvent({
          actorUserId: userRecord.uid,
          entityType: "member",
          entityId: userRecord.uid,
          action: activeInvite ? "INVITATION_ACCEPTED" : "SELF_SIGNUP_MEMBER_CREATED",
          after: {
            ...(activeInvite ? { invitationId: activeInvite.id } : {}),
            role: newMember.role,
            assignedBrandIds: newMember.assignedBrandIds,
          },
          orgId,
          transaction: tx,
        });
      });

      await adminAuth.setCustomUserClaims(userRecord.uid, {
        orgId,
        role: newMember.role,
        isActive: true,
      });
    } catch (dbErr) {
      await adminAuth.deleteUser(userRecord.uid).catch(() => undefined);
      throw dbErr;
    }

    return ok({ uid: userRecord.uid, email: newMember.email, role: newMember.role }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
