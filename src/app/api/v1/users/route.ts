import { handleApiError, okList } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import type { MemberDoc } from "@/types/domain";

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
