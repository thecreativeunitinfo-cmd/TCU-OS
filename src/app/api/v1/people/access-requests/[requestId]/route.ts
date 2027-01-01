import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { createNotifications } from "@/features/notifications/services/notification-writer";
import { requireSession } from "@/server/auth/session";
import { getAdminAuth, getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import {
  CURRENT_SCHEMA_VERSION,
  EMPLOYMENT_TYPES,
  ROLES,
  isAdminRole,
  isSuperAdminRole,
  type AccessRequestDoc,
  type MemberDoc,
} from "@/types/domain";

const decisionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  role: z.enum(ROLES).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  designation: z.string().trim().max(100).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ requestId: string }> },
) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "create");

    const { requestId } = await context.params;
    const input = decisionSchema.parse(await req.json());
    const reqRef = orgSubDoc("accessRequests", requestId, ctx.orgId);
    const reqSnap = await reqRef.get();
    if (!reqSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Access request not found.");
    }

    const request = reqSnap.data() as AccessRequestDoc;
    if (request.status !== "PENDING") {
      throw new AppError(409, "CONFLICT", `Request has already been ${request.status.toLowerCase()}.`);
    }

    const nowIso = new Date().toISOString();

    if (input.decision === "REJECT") {
      await reqRef.update({
        status: "REJECTED",
        reviewedByUid: ctx.uid,
        reviewedAt: nowIso,
        updatedAt: nowIso,
      });
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "accessRequest",
        entityId: requestId,
        action: "ACCESS_REQUEST_REJECTED",
        after: { email: request.email },
        orgId: ctx.orgId,
      });
      return ok({ id: requestId, status: "REJECTED" });
    }

    const adminAuth = getAdminAuth();
    const db = getAdminDb();

    let uid = request.uid;
    if (!uid) {
      try {
        const existingAuth = await adminAuth.getUserByEmail(request.email);
        uid = existingAuth.uid;
      } catch {
        throw new AppError(
          400,
          "BAD_REQUEST",
          "No login account found for this request yet. Ask the user to submit via /signup.",
        );
      }
    }

    const role = input.role ?? request.requestedRole;
    if (isAdminRole(role) && !isSuperAdminRole(ctx.member.role)) {
      throw new AppError(403, "FORBIDDEN", "Only the Superadmin (Founder & Owner) can appoint or assign Admin roles.");
    }
    const employmentType = input.employmentType ?? request.employmentType;
    const designation = input.designation ?? request.designation;

    const newMember: MemberDoc = {
      uid,
      organizationId: ctx.orgId,
      displayName: request.displayName,
      email: request.email,
      role,
      employmentType,
      ...(designation ? { designation } : {}),
      ...(request.phone ? { phone: request.phone } : {}),
      assignedBrandIds: [],
      permissions: [],
      isActive: true,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await db.runTransaction(async (tx) => {
      tx.set(orgSubDoc("members", uid!, ctx.orgId), newMember);
      tx.set(
        db.collection("users").doc(uid!),
        {
          uid,
          displayName: request.displayName,
          email: request.email,
          updatedAt: nowIso,
          createdAt: nowIso,
        },
        { merge: true },
      );
      tx.update(reqRef, {
        status: "APPROVED",
        reviewedByUid: ctx.uid,
        reviewedAt: nowIso,
        updatedAt: nowIso,
      });
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "member",
        entityId: uid!,
        action: "ACCESS_REQUEST_APPROVED",
        after: { requestId, email: request.email, role, employmentType },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    try {
      await adminAuth.setCustomUserClaims(uid, { orgId: ctx.orgId, role, isActive: true });
    } catch (err) {
      console.warn("Non-fatal custom claims error on approval:", err);
    }

    try {
      await createNotifications(
        [
          {
            userId: uid,
            type: "SYSTEM",
            title: "Welcome to TCU-OS!",
            message: "Your access request has been approved by an Admin.",
            linkHref: "/overview",
            dedupeKey: `access-approved:${requestId}`,
          },
        ],
        ctx.orgId,
      );
    } catch (err) {
      console.warn("Non-fatal welcome notification error:", err);
    }

    return ok({ id: requestId, status: "APPROVED", member: newMember });
  } catch (err) {
    return handleApiError(err);
  }
}
