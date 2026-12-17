import { handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { getEffectivePermissionSummary } from "@/server/permissions/rbac";

export async function GET() {
  try {
    const ctx = await requireSession();
    return ok({
      uid: ctx.uid,
      email: ctx.email,
      organizationId: ctx.orgId,
      member: ctx.member,
      permissions: getEffectivePermissionSummary(ctx.member),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
