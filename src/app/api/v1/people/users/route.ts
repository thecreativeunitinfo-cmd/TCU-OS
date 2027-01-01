import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getAdminAuth, getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import {
  CURRENT_SCHEMA_VERSION,
  EMPLOYMENT_TYPES,
  ROLES,
  isAdminRole,
  isSuperAdminRole,
  type MemberDoc,
} from "@/types/domain";

const adminCreateUserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  displayName: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  role: z.enum(ROLES),
  employmentType: z.enum(EMPLOYMENT_TYPES).default("IN_HOUSE"),
  designation: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  specialty: z.string().trim().max(100).optional(),
});

export async function GET() {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "read");

    const snap = await orgCollection("members", ctx.orgId)
      .orderBy("displayName", "asc")
      .limit(100)
      .get();

    const members = snap.docs.map((doc) => doc.data() as MemberDoc);
    return okList(members);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "create");

    const input = adminCreateUserSchema.parse(await req.json());
    if (isAdminRole(input.role) && !isSuperAdminRole(ctx.member.role)) {
      throw new AppError(403, "FORBIDDEN", "Only the Superadmin (Founder & Owner) can appoint or assign Admin roles.");
    }
    const adminAuth = getAdminAuth();
    const db = getAdminDb();

    // Reuse existing Firebase Auth user if already present, otherwise create it
    let uid: string;
    let createdAuthUser = false;
    try {
      const existingAuth = await adminAuth.getUserByEmail(input.email);
      uid = existingAuth.uid;
      const existingMemberSnap = await orgSubDoc("members", uid, ctx.orgId).get();
      if (existingMemberSnap.exists) {
        throw new AppError(409, "CONFLICT", "A team member with this email already exists.");
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      const code = (err as { code?: string }).code;
      if (code && code !== "auth/user-not-found") throw err;
      const userRecord = await adminAuth.createUser({
        email: input.email,
        password: input.password,
        displayName: input.displayName,
        emailVerified: true,
      });
      uid = userRecord.uid;
      createdAuthUser = true;
    }

    const nowIso = new Date().toISOString();
    const newMember: MemberDoc = {
      uid,
      organizationId: ctx.orgId,
      displayName: input.displayName,
      email: input.email,
      role: input.role,
      employmentType: input.employmentType,
      ...(input.designation ? { designation: input.designation } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.specialty ? { specialty: input.specialty } : {}),
      assignedBrandIds: [],
      permissions: [],
      isActive: true,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await db.runTransaction(async (tx) => {
        tx.set(orgSubDoc("members", uid, ctx.orgId), newMember);
        tx.set(
          db.collection("users").doc(uid),
          {
            uid,
            displayName: input.displayName,
            email: input.email,
            photoURL: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          { merge: true },
        );
        await recordAuditEvent({
          actorUserId: ctx.uid,
          entityType: "member",
          entityId: uid,
          action: "MEMBER_CREATED_BY_ADMIN",
          after: {
            email: input.email,
            role: input.role,
            employmentType: input.employmentType,
            designation: input.designation ?? null,
          },
          orgId: ctx.orgId,
          transaction: tx,
        });
      });

      await adminAuth.setCustomUserClaims(uid, {
        orgId: ctx.orgId,
        role: input.role,
        isActive: true,
      });
    } catch (dbErr) {
      if (createdAuthUser) {
        await adminAuth.deleteUser(uid).catch(() => undefined);
      }
      throw dbErr;
    }

    return ok(newMember, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
