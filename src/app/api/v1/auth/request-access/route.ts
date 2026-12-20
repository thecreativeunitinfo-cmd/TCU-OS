import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { createNotifications } from "@/features/notifications/services/notification-writer";
import { getAdminAuth, getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import {
  CURRENT_SCHEMA_VERSION,
  EMPLOYMENT_TYPES,
  ROLES,
  type AccessRequestDoc,
  type MemberDoc,
} from "@/types/domain";

const accessRequestSchema = z.object({
  displayName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128).optional(),
  phone: z.string().trim().max(30).optional(),
  designation: z.string().trim().max(100).optional(),
  requestedRole: z.enum(ROLES).default("UI_UX_GRAPHIC_DESIGNER"),
  employmentType: z.enum(EMPLOYMENT_TYPES).default("IN_HOUSE"),
  note: z.string().trim().max(400).optional(),
  idToken: z.string().min(10).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const input = accessRequestSchema.parse(await req.json());
    const orgId = getOrgId();
    const adminAuth = getAdminAuth();

    let uid: string | undefined;
    let email = input.email;

    if (input.idToken) {
      const decoded = await adminAuth.verifyIdToken(input.idToken, true);
      uid = decoded.uid;
      if (decoded.email) email = decoded.email.toLowerCase();
    } else {
      try {
        const existingAuth = await adminAuth.getUserByEmail(email);
        uid = existingAuth.uid;
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code && code !== "auth/user-not-found") throw err;
        if (!input.password) {
          throw new AppError(400, "BAD_REQUEST", "Please create a password (minimum 8 characters).");
        }
        const created = await adminAuth.createUser({
          email,
          password: input.password,
          displayName: input.displayName,
          emailVerified: false,
        });
        uid = created.uid;
      }
    }

    if (uid) {
      const existingMember = await orgSubDoc("members", uid, orgId).get();
      if (existingMember.exists) {
        const member = existingMember.data() as MemberDoc;
        if (member.isActive) {
          throw new AppError(
            409,
            "CONFLICT",
            "Your account is already approved. Please sign in instead.",
          );
        }
        throw new AppError(403, "FORBIDDEN", "Your account has been deactivated by an Admin.");
      }
    }

    const existingReqSnap = await orgCollection("accessRequests", orgId)
      .where("email", "==", email)
      .where("status", "==", "PENDING")
      .limit(1)
      .get();

    const nowIso = new Date().toISOString();
    if (!existingReqSnap.empty) {
      const existingRef = existingReqSnap.docs[0]!.ref;
      await existingRef.update({
        ...(uid ? { uid } : {}),
        displayName: input.displayName,
        ...(input.phone ? { phone: input.phone } : {}),
        ...(input.designation ? { designation: input.designation } : {}),
        requestedRole: input.requestedRole,
        employmentType: input.employmentType,
        ...(input.note ? { note: input.note } : {}),
        updatedAt: nowIso,
      });
      return ok({ id: existingRef.id, status: "PENDING", updated: true }, 200);
    }

    const ref = orgCollection("accessRequests", orgId).doc();
    const doc: AccessRequestDoc = {
      id: ref.id,
      organizationId: orgId,
      ...(uid ? { uid } : {}),
      email,
      displayName: input.displayName,
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.designation ? { designation: input.designation } : {}),
      requestedRole: input.requestedRole,
      employmentType: input.employmentType,
      ...(input.note ? { note: input.note } : {}),
      status: "PENDING",
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await ref.set(doc);

    // Notify all active Admins via in-app alert
    try {
      const membersSnap = await orgCollection("members", orgId).get();
      const adminUids = membersSnap.docs
        .map((d) => d.data() as MemberDoc)
        .filter(
          (m) =>
            m.isActive &&
            (m.role === "FOUNDER_DIRECTOR" ||
              m.role === "HR_MANAGER_PR" ||
              m.role === "OWNER" ||
              m.role === "ADMIN"),
        )
        .map((m) => m.uid);

      if (adminUids.length > 0) {
        await createNotifications(
          adminUids.map((adminUid) => ({
            userId: adminUid,
            type: "SYSTEM",
            title: `New access request: ${input.displayName}`,
            message: `${email} requested access to TCU-OS.`,
            linkHref: "/people/team?tab=requests",
            dedupeKey: `access-req:${ref.id}:${adminUid}`,
          })),
          orgId,
        );
      }
    } catch (err) {
      console.warn("Non-fatal admin notification error on access request:", err);
    }

    return ok({ id: ref.id, status: "PENDING" }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
