import { ok } from "@/lib/api/response";
import { getOrgId } from "@/server/firebase-admin/admin";

export async function GET() {
  return ok({
    status: "ok",
    organizationId: getOrgId(),
    timestamp: new Date().toISOString(),
  });
}
