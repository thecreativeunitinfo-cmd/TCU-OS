import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createInvitationSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { CURRENT_SCHEMA_VERSION, type InvitationDoc } from "@/types/domain";

export async function GET() {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "read");

    const snap = await orgCollection("invitations", ctx.orgId)
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    return okList(snap.docs.map((doc) => doc.data() as InvitationDoc));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "create");

    const input = createInvitationSchema.parse(await req.json());
    const existingMember = await orgCollection("members", ctx.orgId)
      .where("email", "==", input.email)
      .limit(1)
      .get();

    if (!existingMember.empty) {
      throw new AppError(409, "CONFLICT", "A team member with this email already exists.");
    }

    const existingInvite = await orgCollection("invitations", ctx.orgId)
      .where("email", "==", input.email)
      .where("status", "==", "PENDING")
      .limit(1)
      .get();

    if (!existingInvite.empty) {
      throw new AppError(409, "CONFLICT", "A pending invitation already exists for this email.");
    }

    const inviteRef = orgCollection("invitations", ctx.orgId).doc();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + input.expiresInDays * 86_400_000).toISOString();
    const nowIso = now.toISOString();

    const invitation: InvitationDoc = {
      id: inviteRef.id,
      organizationId: ctx.orgId,
      email: input.email,
      displayName: input.displayName,
      role: input.role,
      employmentType: input.employmentType,
      ...(input.specialty ? { specialty: input.specialty } : {}),
      assignedBrandIds: input.assignedBrandIds,
      permissions: input.permissions,
      status: "PENDING",
      invitedById: ctx.uid,
      expiresAt,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(inviteRef, invitation);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "invitation",
        entityId: invitation.id,
        action: "INVITATION_CREATED",
        after: {
          email: invitation.email,
          role: invitation.role,
          assignedBrandIds: invitation.assignedBrandIds,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(invitation, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
