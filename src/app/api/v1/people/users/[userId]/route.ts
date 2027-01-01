import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { updateMemberSchema } from "@/lib/validation/schemas";
import { invalidateSessionCacheByUid, requireSession } from "@/server/auth/session";
import { getAdminAuth, getAdminDb, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { createNotifications } from "@/features/notifications/services/notification-writer";
import { formatRoleLabel, isAdminRole, isSuperAdminRole, type MemberDoc } from "@/types/domain";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "update");

    const { userId } = await context.params;
    const input = updateMemberSchema.parse(await req.json());
    const memberRef = orgSubDoc("members", userId, ctx.orgId);

    const updatedMember = await getAdminDb().runTransaction(async (tx) => {
      const snap = await tx.get(memberRef);
      if (!snap.exists) {
        throw new AppError(404, "NOT_FOUND", "User membership not found.");
      }

      const existing = snap.data() as MemberDoc;
      if (existing.uid !== ctx.uid && isAdminRole(existing.role) && !isSuperAdminRole(ctx.member.role)) {
        throw new AppError(403, "FORBIDDEN", "Only the Superadmin (Founder & Owner) can modify an Admin account.");
      }
      if (input.role && input.role !== existing.role && isAdminRole(input.role) && !isSuperAdminRole(ctx.member.role)) {
        throw new AppError(403, "FORBIDDEN", "Only the Superadmin (Founder & Owner) can appoint or assign Admin roles.");
      }
      if (existing.uid === ctx.uid && input.isActive === false) {
        throw new AppError(409, "CONFLICT", "You cannot deactivate your own account.");
      }
      if (existing.uid === ctx.uid && input.role && isSuperAdminRole(existing.role) && !isSuperAdminRole(input.role)) {
        throw new AppError(409, "CONFLICT", "You cannot remove your own Superadmin role.");
      }
      if (existing.uid === ctx.uid && input.role && !isAdminRole(input.role)) {
        throw new AppError(409, "CONFLICT", "You cannot remove your own Admin role.");
      }

      const next: MemberDoc = {
        ...existing,
        role: input.role ?? existing.role,
        employmentType: input.employmentType ?? existing.employmentType,
        assignedBrandIds: input.assignedBrandIds ?? existing.assignedBrandIds,
        permissions: input.permissions ?? existing.permissions,
        isActive: input.isActive ?? existing.isActive,
        displayName: input.displayName ?? existing.displayName,
        ...(input.specialty === null
          ? {}
          : { specialty: input.specialty ?? existing.specialty }),
        ...(input.reportsToUid === null
          ? {}
          : { reportsToUid: input.reportsToUid ?? existing.reportsToUid }),
        updatedAt: new Date().toISOString(),
      };
      if (input.specialty === null) {
        delete next.specialty;
      }
      if (input.reportsToUid === null) {
        delete next.reportsToUid;
      }

      tx.set(memberRef, next);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "member",
        entityId: userId,
        action: "MEMBER_UPDATED",
        before: {
          role: existing.role,
          assignedBrandIds: existing.assignedBrandIds,
          isActive: existing.isActive,
        },
        after: {
          role: next.role,
          assignedBrandIds: next.assignedBrandIds,
          isActive: next.isActive,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return next;
    });

    // Keep Firebase Auth claims and activation state in sync with member record.
    const adminAuth = getAdminAuth();
    await adminAuth.setCustomUserClaims(userId, {
      orgId: ctx.orgId,
      role: updatedMember.role,
      isActive: updatedMember.isActive,
    });

    if (input.isActive === false) {
      await adminAuth.updateUser(userId, { disabled: true });
      await adminAuth.revokeRefreshTokens(userId);
    } else if (input.isActive === true) {
      await adminAuth.updateUser(userId, { disabled: false });
    }

    // Notify employee/intern in-app when their role or access changes
    if (userId !== ctx.uid && updatedMember.isActive) {
      await createNotifications(
        [
          {
            userId,
            type: "SYSTEM",
            title: "Your TCU-OS access was updated",
            message: `Role: ${formatRoleLabel(updatedMember.role)}`,
            linkHref: "/account/profile",
            dedupeKey: `member_update_${userId}_${Date.now()}`,
          },
        ],
        ctx.orgId,
      ).catch(() => {});
    }

    invalidateSessionCacheByUid(userId);
    return ok(updatedMember);
  } catch (err) {
    return handleApiError(err);
  }
}
