import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { requireSession } from "@/server/auth/session";
import { getOrgId } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { runMonthlyRollover } from "@/features/finance/services/monthly-automation";

const rolloverSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be YYYY-MM.")
    .optional(),
  mode: z.enum(["plans", "invoices", "both"]).default("both"),
  dryRun: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET?.trim();
    const isCronAuthorized =
      Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

    let orgId = getOrgId();
    let actorUserId = "system-cron";

    if (!isCronAuthorized) {
      const ctx = await requireSession();
      assertPermission(ctx.member, "invoices", "create");
      assertPermission(ctx.member, "deliverablePlans", "create");
      orgId = ctx.orgId;
      actorUserId = ctx.uid;
    }

    const rawBody = await req.json().catch(() => ({}));
    const input = rolloverSchema.parse(rawBody);
    const month = input.month ?? getTodayIsoDate().slice(0, 7);

    const result = await runMonthlyRollover({
      orgId,
      month,
      actorUserId,
      mode: input.mode,
      dryRun: input.dryRun,
    });

    return ok(result);
  } catch (err) {
    if (err instanceof AppError) return handleApiError(err);
    return handleApiError(err);
  }
}
