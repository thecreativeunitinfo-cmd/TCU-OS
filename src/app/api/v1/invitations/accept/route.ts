import { cookies } from "next/headers";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { SESSION_COOKIE_NAME } from "@/server/auth/session";
import { getAdminAuth, getAdminDb, getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import { CURRENT_SCHEMA_VERSION, type InvitationDoc, type MemberDoc } from "@/types/domain";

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
      throw new AppError(400, "BAD_REQUEST", "Verified email is required to accept an invitation.");
    }

    const orgId = getOrgId();
    const memberRef = orgSubDoc("members", decoded.uid, orgId);
    const userRef = getAdminDb().collection("users").doc(decoded.uid);

    const member = await getAdminDb().runTransaction(async (tx) => {
      const existingMember = await tx.get(memberRef);
      if (existingMember.exists) {
        return existingMember.data() as MemberDoc;
      }

      const inviteQuery = orgCollection("invitations", orgId)
        .where("email", "==", email)
        .where("status", "==", "PENDING")
        .limit(1);
      const inviteSnap = await tx.get(inviteQuery);

      if (inviteSnap.empty) {
        throw new AppError(403, "FORBIDDEN", "No valid pending invitation found for this email.");
      }

      const inviteDoc = inviteSnap.docs[0]!;
      const invite = inviteDoc.data() as InvitationDoc;

      if (Date.parse(invite.expiresAt) < Date.now()) {
        tx.update(inviteDoc.ref, { status: "EXPIRED", updatedAt: new Date().toISOString() });
        throw new AppError(403, "FORBIDDEN", "Your invitation has expired.");
      }

      const nowIso = new Date().toISOString();
      const newMember: MemberDoc = {
        uid: decoded.uid,
        organizationId: orgId,
        displayName: invite.displayName || decoded.name || email,
        email,
        role: invite.role,
        employmentType: invite.employmentType ?? (invite.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE"),
        ...(invite.specialty ? { specialty: invite.specialty } : {}),
        assignedBrandIds: invite.assignedBrandIds ?? [],
        permissions: invite.permissions ?? [],
        isActive: true,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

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
      tx.update(inviteDoc.ref, {
        status: "ACCEPTED",
        acceptedAt: nowIso,
        acceptedByUid: decoded.uid,
        updatedAt: nowIso,
      });

      await recordAuditEvent({
        actorUserId: decoded.uid,
        entityType: "member",
        entityId: decoded.uid,
        action: "INVITATION_ACCEPTED",
        after: {
          invitationId: invite.id,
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
