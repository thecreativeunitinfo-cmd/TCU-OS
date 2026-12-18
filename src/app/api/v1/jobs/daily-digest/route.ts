import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { dailyDigestJobSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { runDailyDigestJob } from "@/features/notifications/services/notification-writer";
import { DEFAULT_ORG_ID, type JobRunDoc } from "@/types/domain";

function matchesCronSecret(headerValue: string | null): boolean {
  const configured = process.env.CRON_SECRET?.trim();
  if (!configured || !headerValue) return false;
  const expected = `Bearer ${configured}`;
  if (headerValue.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(headerValue), Buffer.from(expected));
}

async function authorizeJobCaller(req: NextRequest): Promise<{
  orgId: string;
  actorUserId: string;
}> {
  if (matchesCronSecret(req.headers.get("authorization"))) {
    return { orgId: DEFAULT_ORG_ID, actorUserId: "system:cron" };
  }

  const ctx = await requireSession();
  if (
    ctx.member.role !== "OWNER" &&
    ctx.member.role !== "ADMIN" &&
    ctx.member.role !== "OPS_MANAGER"
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only OWNER, ADMIN, or OPS_MANAGER may run scheduled digest jobs.",
    );
  }
  return { orgId: ctx.orgId, actorUserId: ctx.uid };
}

export async function GET() {
  try {
    const ctx = await requireSession();
    if (
      ctx.member.role !== "OWNER" &&
      ctx.member.role !== "ADMIN" &&
      ctx.member.role !== "OPS_MANAGER"
    ) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only OWNER, ADMIN, or OPS_MANAGER may inspect scheduled job runs.",
      );
    }

    const snap = await orgCollection("jobRuns", ctx.orgId).get();
    const runs = snap.docs
      .map((d) => d.data() as JobRunDoc)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 15);

    return ok({ runs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, actorUserId } = await authorizeJobCaller(req);
    const raw = await req.text();
    const input = dailyDigestJobSchema.parse(raw.trim() ? JSON.parse(raw) : {});

    const result = await runDailyDigestJob({
      orgId,
      dateKey: input.dateKey,
      actorUserId,
      force: input.force,
    });

    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
