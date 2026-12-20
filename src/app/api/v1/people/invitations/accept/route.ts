import { cookies } from "next/headers";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { SESSION_COOKIE_NAME } from "@/server/auth/session";
import { buildMemberDoc, canBootstrapInitialOwner } from "@/server/auth/provision-member";
import { getAdminAuth, getAdminDb, getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import type { InvitationDoc, MemberDoc } from "@/types/domain";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
    const email = decoded.email?.toLowerCase();
    if (!email) {
      throw new AppError(400, "BAD_REQUEST", "A valid email address is required.");
    }

    const orgId = getOrgId();
    const db = getAdminDb();
    const memberRef = orgSubDoc("members", decoded.uid, orgId);
    const userRef = db.collection("users").doc(decoded.uid);
    const allowBootstrap = await canBootstrapInitialOwner({ email, orgId });

    const member = await db.runTransaction(async (tx) => {
      const existingMember = await tx.get(memberRef);
      if (existingMember.exists) {
        const existing = existingMember.data() as MemberDoc;
        if (!existing.isActive) {
          throw new AppError(403, "FORBIDDEN", "Your account has been deactivated.");
        }
        return existing;
      }

      const inviteQuery = orgCollection("invitations", orgId)
        .where("email", "==", email)
        .where("status", "==", "PENDING")
        .limit(1);
      const inviteSnap = await tx.get(inviteQuery);

      const inviteDoc = inviteSnap.empty ? null : inviteSnap.docs[0]!;
      const rawInvite = inviteDoc ? (inviteDoc.data() as InvitationDoc) : null;
      const activeInvite =
        rawInvite && Date.parse(rawInvite.expiresAt) >= Date.now() ? rawInvite : null;

      if (inviteDoc && rawInvite && !activeInvite) {
        tx.update(inviteDoc.ref, { status: "EXPIRED", updatedAt: new Date().toISOString() });
      }

      if (!activeInvite && !allowBootstrap) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Access denied. An Owner or Admin must add or invite your email before you can access TCU-OS.",
        );
      }

      const fallbackRole = activeInvite ? activeInvite.role : "FOUNDER_DIRECTOR";

      const nowIso = new Date().toISOString();
      const newMember = buildMemberDoc({
        uid: decoded.uid,
        orgId,
        email,
        displayName: activeInvite?.displayName || decoded.name || email,
        nowIso,
        invite: activeInvite,
        fallbackRole,
      });

      tx.set(memberRef, newMember);
      tx.set(
        userRef,
        {
          uid: decoded.uid,
          displayName: newMember.displayName,
          email,
          photoURL: decoded.picture ?? null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true },
      );

      if (inviteDoc && activeInvite) {
        tx.update(inviteDoc.ref, {
          status: "ACCEPTED",
          acceptedAt: nowIso,
          acceptedByUid: decoded.uid,
          updatedAt: nowIso,
        });
      }

      await recordAuditEvent({
        actorUserId: decoded.uid,
        entityType: "member",
        entityId: decoded.uid,
        action: activeInvite ? "INVITATION_ACCEPTED" : "SELF_SIGNUP_MEMBER_CREATED",
        after: {
          ...(activeInvite ? { invitationId: activeInvite.id } : {}),
          role: newMember.role,
          assignedBrandIds: newMember.assignedBrandIds,
        },
        orgId,
        transaction: tx,
      });

      return newMember;
    });

    await adminAuth.setCustomUserClaims(decoded.uid, {
      orgId,
      role: member.role,
      isActive: member.isActive,
    });

    return ok(member, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
