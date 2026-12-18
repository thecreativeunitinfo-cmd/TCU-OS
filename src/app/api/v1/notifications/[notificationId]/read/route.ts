import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { markNotificationReadSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import type { NotificationDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ notificationId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { notificationId } = await context.params;
    const raw = await req.text();
    const input = markNotificationReadSchema.parse(raw.trim() ? JSON.parse(raw) : {});

    const ref = orgSubDoc("notifications", notificationId, ctx.orgId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Notification not found.");
    }

    const doc = snap.data() as NotificationDoc;
    if (doc.userId !== ctx.uid) {
      throw new AppError(403, "FORBIDDEN", "Cannot update another user's notification.");
    }

    const nextReadAt = input.read ? doc.readAt ?? new Date().toISOString() : null;
    await ref.update({ readAt: nextReadAt });

    return ok({
      ...doc,
      readAt: nextReadAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
