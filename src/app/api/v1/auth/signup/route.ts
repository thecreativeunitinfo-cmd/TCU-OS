import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { signupRequestSchema } from "@/lib/validation/schemas";
import { getAdminAuth, getAdminDb, getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import { CURRENT_SCHEMA_VERSION, type InvitationDoc, type MemberDoc } from "@/types/domain";

export async function POST(req: NextRequest) {
  try {
    const input = signupRequestSchema.parse(await req.json());
    const orgId = getOrgId();
    const adminAuth = getAdminAuth();
    const db = getAdminDb();

    // 1. Verify an active pending invitation exists before creating any Auth account.
    const inviteSnap = await orgCollection("invitations", orgId)
      .where("email", "==", input.email)
      .where("status", "==", "PENDING")
      .limit(1)
      .get();

    if (inviteSnap.empty) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "An active team invitation is required to sign up.",
      );
    }

    const inviteDoc = inviteSnap.docs[0]!;
    const invite = inviteDoc.data() as InvitationDoc;

    if (Date.parse(invite.expiresAt) < Date.now()) {
      await inviteDoc.ref.update({ status: "EXPIRED", updatedAt: new Date().toISOString() });
      throw new AppError(403, "FORBIDDEN", "Your invitation has expired. Request a new one from Admin.");
    }

    // 2. Reject if the email already has a Firebase Auth user (they should use /login).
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

    const resolvedName = input.displayName || invite.displayName || input.email;

    // 3. Create Firebase Auth user and activate membership atomically.
    const userRecord = await adminAuth.createUser({
      email: input.email,
      password: input.password,
      displayName: resolvedName,
      emailVerified: false,
    });

    const nowIso = new Date().toISOString();
    const memberRef = orgSubDoc("members", userRecord.uid, orgId);
    const userRef = db.collection("users").doc(userRecord.uid);

    const newMember: MemberDoc = {
      uid: userRecord.uid,
      organizationId: orgId,
      displayName: resolvedName,
      email: input.email,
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
        tx.update(inviteDoc.ref, {
          status: "ACCEPTED",
          acceptedAt: nowIso,
          acceptedByUid: userRecord.uid,
          updatedAt: nowIso,
        });

        await recordAuditEvent({
          actorUserId: userRecord.uid,
          entityType: "member",
          entityId: userRecord.uid,
          action: "INVITATION_ACCEPTED",
          after: {
            invitationId: invite.id,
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
      // Roll back Auth user creation if Firestore provisioning failed so retries stay clean.
      await adminAuth.deleteUser(userRecord.uid).catch(() => undefined);
      throw dbErr;
    }

    return ok({ uid: userRecord.uid, email: newMember.email, role: newMember.role }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
