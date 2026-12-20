import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { buildMemberDoc, canBootstrapInitialOwner } from "@/server/auth/provision-member";
import {
  getAdminAuth,
  getAdminDb,
  getOrgId,
  orgCollection,
  orgSubDoc,
} from "@/server/firebase-admin/admin";
import { SESSION_COOKIE_NAME, SESSION_EXPIRES_IN_MS } from "@/server/auth/session";
import { recordAuditEvent } from "@/server/services/audit";
import type { InvitationDoc, MemberDoc } from "@/types/domain";

const sessionRequestSchema = z.object({
  idToken: z.string().min(10),
});

export async function POST(req: NextRequest) {
  try {
    const body = sessionRequestSchema.parse(await req.json());
    const auth = getAdminAuth();
    let decoded: { uid: string; email?: string; name?: string };
    try {
      decoded = await auth.verifyIdToken(body.idToken, true);
    } catch {
      throw new AppError(401, "UNAUTHORIZED", "Invalid or expired sign-in token.");
    }
    const orgId = getOrgId();

    const email = decoded.email?.toLowerCase();
    if (!email) {
      throw new AppError(400, "BAD_REQUEST", "A valid email address is required to sign in.");
    }

    const memberRef = orgSubDoc("members", decoded.uid, orgId);
    const memberSnap = await memberRef.get();
    if (memberSnap.exists) {
      const member = memberSnap.data() as MemberDoc;
      if (!member.isActive) {
        throw new AppError(403, "FORBIDDEN", "Your account has been deactivated.");
      }
    } else {
      // Auto-provision first-time Google/Email sign-ins so users aren't bounced
      // into a silent /login <-> /overview redirect loop.
      const db = getAdminDb();
      const inviteSnap = await orgCollection("invitations", orgId)
        .where("email", "==", email)
        .where("status", "==", "PENDING")
        .limit(1)
        .get();
      const inviteDoc = inviteSnap.empty ? null : inviteSnap.docs[0]!;
      const rawInvite = inviteDoc ? (inviteDoc.data() as InvitationDoc) : null;
      const activeInvite =
        rawInvite && Date.parse(rawInvite.expiresAt) >= Date.now() ? rawInvite : null;

      const allowBootstrap = activeInvite
        ? false
        : await canBootstrapInitialOwner({ email, orgId });

      if (!activeInvite && !allowBootstrap) {
        if (inviteDoc && rawInvite && !activeInvite) {
          await inviteDoc.ref.update({ status: "EXPIRED", updatedAt: new Date().toISOString() });
        }
        throw new AppError(
          403,
          "FORBIDDEN",
          "Access denied. An Owner or Admin must add or invite your email before you can access TCU-OS.",
          [{ reason: "APPROVAL_REQUIRED", email }],
        );
      }

      const fallbackRole = activeInvite ? activeInvite.role : "FOUNDER_DIRECTOR";
      const nowIso = new Date().toISOString();
      const displayName =
        decoded.name || activeInvite?.displayName || email.split("@")[0] || email;
      const newMember = buildMemberDoc({
        uid: decoded.uid,
        orgId,
        email,
        displayName,
        nowIso,
        invite: activeInvite,
        fallbackRole,
      });

      await db.runTransaction(async (tx) => {
        tx.set(memberRef, newMember);
        tx.set(
          db.collection("users").doc(decoded.uid),
          {
            uid: decoded.uid,
            displayName,
            email,
            organizationIds: [orgId],
            updatedAt: nowIso,
            createdAt: nowIso,
          },
          { merge: true },
        );
        if (inviteDoc && activeInvite) {
          tx.update(inviteDoc.ref, {
            status: "ACCEPTED",
            acceptedByUid: decoded.uid,
            acceptedAt: nowIso,
            updatedAt: nowIso,
          });
        }
      });

      try {
        await auth.setCustomUserClaims(decoded.uid, {
          orgId,
          role: newMember.role,
          isActive: newMember.isActive,
        });
      } catch (err) {
        console.warn("Non-fatal custom claims sync error during sign-in:", err);
      }

      try {
        await recordAuditEvent({
          orgId,
          actorUserId: decoded.uid,
          action: activeInvite ? "INVITATION_ACCEPTED" : "MEMBER_PROVISIONED",
          entityType: "members",
          entityId: decoded.uid,
          after: {
            email,
            role: newMember.role,
            displayName,
            source: activeInvite ? "INVITATION" : "SIGN_IN",
          },
        });
      } catch (err) {
        console.warn("Non-fatal audit log error during sign-in:", err);
      }
    }

    const sessionCookie = await auth.createSessionCookie(body.idToken, {
      expiresIn: SESSION_EXPIRES_IN_MS,
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
    const response = ok({ authenticated: true, uid: decoded.uid });
    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_EXPIRES_IN_MS / 1000),
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
