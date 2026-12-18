import { ok } from "@/lib/api/response";
import { isAuthEnabled } from "@/server/auth/auth-flag";
import { getOrgId } from "@/server/firebase-admin/admin";
import { isR2Configured } from "@/server/storage/r2";

export async function GET() {
  return ok({
    status: "ok",
    organizationId: getOrgId(),
    authEnabled: isAuthEnabled(),
    r2Configured: isR2Configured(),
    cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
    timestamp: new Date().toISOString(),
  });
}
